/* A prévia conversa só com o serviço local do ateliê. */
(() => {
  const form = document.querySelector('#at-form');
  const campo = form.querySelector('textarea');
  const foto = document.querySelector('#at-imagem');
  const legenda = document.querySelector('#at-legenda');
  const aviso = form.querySelector('#at-aviso');
  const status = form.querySelector('#at-status');
  const gerar = form.querySelector('#at-gerar');
  const usar = form.querySelector('#at-usar');
  const amostra = 'Uma carpa subindo a correnteza com flores de cerejeira, em preto e cinza.';
  const formatos = {esboco:'Esboço', arte:'Arte final', pele:'Simulação na pele'};
  const modo = () => form.elements.modo.value;
  let resultado = null;
  let online = false;
  let ocupado = false;
  campo.value = amostra;

  function mostrar() {
    const exemplo = campo.value.trim() === amostra && !form.querySelector('#at-ref').files.length && !form.querySelector('#at-japa').files.length;
    usar.disabled = ocupado || campo.value.trim().length < 5;
    gerar.disabled = ocupado || !online;
    foto.src = resultado || 'atelier/' + modo() + '.jpg';
    foto.alt = resultado ? formatos[modo()] + ' para a ideia descrita' : 'Amostra de carpa · ' + formatos[modo()];
    legenda.textContent = resultado ? formatos[modo()] + ' · criação por IA' : 'Amostra de carpa · ' + formatos[modo()] + ' · gerada por IA';
    usar.textContent = resultado || exemplo ? 'Levar esta imagem ao orçamento' : 'Levar minha ideia ao orçamento';
    return exemplo;
  }
  function referencias() {
    return ['at-ref','at-japa'].map(id => document.getElementById(id).files[0]).filter(Boolean);
  }
  function validarArquivo(file) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024)
      throw new Error('Escolhe uma foto JPG, PNG ou WebP de até 10 MB.');
  }
  form.oninput = () => { resultado = null; status.textContent = ''; mostrar(); };
  const urls = [];
  form.onchange = e => {
    if (e.target.type !== 'file') return;
    try { referencias().forEach(validarArquivo); }
    catch (err) { e.target.value = ''; status.textContent = err.message; }
    urls.splice(0).forEach(url => URL.revokeObjectURL(url));
    const mini = document.getElementById('at-mini');
    mini.replaceChildren();
    for (const file of referencias()) {
      const image = new Image(); image.alt = file.name;
      image.src = URL.createObjectURL(file); urls.push(image.src); mini.append(image);
    }
    mostrar();
  };
  async function executar(acao) {
    if (ocupado || !form.reportValidity()) return;
    ocupado = true;
    const controles = [...form.querySelectorAll('input,textarea,button')];
    controles.forEach(el => el.disabled = true);
    try { await acao(); }
    catch (err) { status.textContent = err.message; }
    finally { ocupado = false; controles.forEach(el => el.disabled = false); mostrar(); }
  }
  form.onsubmit = e => {
    e.preventDefault();
    if (!online) return;
    executar(async () => {
      status.textContent = 'Desenhando tua ideia…';
      const inputs = ['at-ref','at-japa'];
      const refs = [];
      for (const id of inputs) {
        const file = document.getElementById(id).files[0];
        if (file) refs.push({tipo:id === 'at-japa' ? 'portfolio' : 'cliente', imagem:await reduzirImagem(file,1024)});
      }
      const response = await fetch('/atelier-api/gerar', {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ideia:campo.value.trim(), modo:modo(), refs})});
      const data = await response.json();
      if (!response.ok || !data.imagem) throw new Error(data.erro || 'A imagem não ficou pronta. Tenta novamente.');
      resultado = await reduzirImagem(await (await fetch(data.imagem)).blob(), 920);
      status.textContent = 'Tua imagem está pronta. Tu pode ajustar a ideia ou pedir o orçamento.';
    });
  };
  usar.onclick = () => executar(async () => {
    const refs = await Promise.all(referencias().map(file => reduzirImagem(file,520)));
    if (resultado) refs.unshift(resultado);
    else if (mostrar()) refs.unshift('atelier/' + modo() + '.jpg');
    abrirPrancheta({tipo:'exclusiva', ideia:campo.value.trim(), refs});
  });
  aviso.textContent = 'Prévia local com três amostras prontas. Tu pode experimentar os formatos e montar teu pedido.';
  mostrar();
  if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
    fetch('/atelier-api/status').then(r => r.json()).then(data => {
      online = data.ativo === true;
      if (online) aviso.textContent = 'Ao gerar, a descrição e as referências escolhidas são enviadas ao provedor de imagens.';
      mostrar();
    }).catch(() => {});
  }
})();
