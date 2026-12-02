/* =========================================
   BANCO DE DADOS (INDEXEDDB VIA DEXIE)
   ========================================= */
const db = new Dexie('SamTechDB_v3');
db.version(1).stores({
    clientes: '++id, nome, contato, endereco',
    marcas: '++id, nome',
    modelos: '++id, marcaId, nome',
    pecas: '++id, nome, categoria, modeloId, estoque, custo, venda',
    compatibilidade: '++id, pecaId, modeloId',
    ordens: '++id, clienteId, status, pago, dataEntrada, total'
});

// Variáveis Globais
let signaturePad;
let osItens = []; // Array temporário para os itens da OS atual
const categoriasPecas = ['Tela', 'Bateria', 'Conector de Carga', 'Tampa Traseira', 'Câmera', 'Alto-falante', 'Flex', 'Placa', 'Outros'];

/* =========================================
   INICIALIZAÇÃO
   ========================================= */
document.addEventListener('DOMContentLoaded', async () => {
    // 1. Configurar Data Atual
    document.getElementById('os-data-entrada').value = new Date().toISOString().split('T')[0];

    // 2. Configurar Assinatura
    const canvas = document.getElementById('assinatura-canvas');
    if(canvas) {
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        canvas.width = canvas.offsetWidth * ratio;
        canvas.height = canvas.offsetHeight * ratio;
        canvas.getContext("2d").scale(ratio, ratio);
        signaturePad = new SignaturePad(canvas, { backgroundColor: 'rgba(255,255,255,0)' });
    }

    // 3. Popular Categorias de Peças
    const selectCat = document.getElementById('peca-categoria');
    selectCat.innerHTML = '<option value="">Selecione...</option>' + categoriasPecas.map(c => `<option value="${c}">${c}</option>`).join('');

    // 4. Carregar Dados Iniciais
    await carregarMarcasModelos();
    await carregarClientes();
    await carregarPecas();
});

/* =========================================
   NAVEGAÇÃO DE TELAS
   ========================================= */
function mudarTela(telaId, btn) {
    document.querySelectorAll('.tela').forEach(t => t.classList.remove('active'));
    document.getElementById(telaId).classList.add('active');
    
    // Atualiza menu inferior
    if(btn) {
        document.querySelectorAll('.bottom-nav button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    }

    // Ações ao abrir tela
    if(telaId === 'tela-clientes') carregarClientes();
    if(telaId === 'tela-estoque') { carregarPecas(); carregarMarcasModelos(); }
    if(telaId === 'tela-os') carregarSelectsOS();
    if(telaId === 'tela-relatorios') gerarRelatorio();
}

function mudarAbaEstoque(abaId, btn) {
    document.querySelectorAll('.sub-tela').forEach(t => t.classList.remove('active'));
    document.getElementById(abaId).classList.add('active');
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

/* =========================================
   MÓDULO: CLIENTES
   ========================================= */
async function salvarCliente(event) {
    event.preventDefault();
    const id = document.getElementById('cli-id').value;
    const nome = document.getElementById('cli-nome').value.trim();
    const contato = document.getElementById('cli-contato').value.trim();
    const endereco = document.getElementById('cli-endereco').value.trim();

    if(id) {
        await db.clientes.update(parseInt(id), { nome, contato, endereco });
        alert("Cliente atualizado!");
    } else {
        await db.clientes.add({ nome, contato, endereco });
        alert("Cliente cadastrado!");
    }
    cancelarEdicaoCliente();
    carregarClientes();
}

async function carregarClientes() {
    const clientes = await db.clientes.toArray();
    const div = document.getElementById('lista-clientes');
    
    if(clientes.length === 0) {
        div.innerHTML = '<p style="text-align:center; color:var(--text-muted);">Nenhum cliente cadastrado.</p>';
        return;
    }

    div.innerHTML = clientes.map(c => `
        <div class="list-item">
            <div class="list-item-info">
                <b>${c.nome}</b>
                <small>📞 ${c.contato} ${c.endereco ? `| 📍 ${c.endereco}` : ''}</small>
            </div>
            <div style="display:flex; gap:5px;">
                <button class="btn-secondary" style="width:auto; padding:5px 10px; margin:0;" onclick="editarCliente(${c.id})">✏️</button>
                <button class="btn-danger" style="width:auto; padding:5px 10px; margin:0;" onclick="excluirCliente(${c.id})">🗑️</button>
            </div>
        </div>
    `).join('');
}

async function editarCliente(id) {
    const c = await db.clientes.get(id);
    document.getElementById('cli-id').value = c.id;
    document.getElementById('cli-nome').value = c.nome;
    document.getElementById('cli-contato').value = c.contato;
    document.getElementById('cli-endereco').value = c.endereco || '';
    document.getElementById('btn-cancelar-cli').classList.remove('hidden');
    window.scrollTo(0, 0);
}

function cancelarEdicaoCliente() {
    document.getElementById('form-cliente').reset();
    document.getElementById('cli-id').value = '';
    document.getElementById('btn-cancelar-cli').classList.add('hidden');
}

async function excluirCliente(id) {
    if(confirm("Tem certeza que deseja excluir este cliente?")) {
        await db.clientes.delete(id);
        carregarClientes();
    }
}

/* =========================================
   MÓDULO: MARCAS E MODELOS
   ========================================= */
async function salvarMarca(event) {
    event.preventDefault();
    const nome = document.getElementById('marca-nome').value.trim();
    await db.marcas.add({ nome });
    document.getElementById('marca-nome').value = '';
    alert("Marca adicionada!");
    carregarMarcasModelos();
}

async function salvarModelo(event) {
    event.preventDefault();
    const marcaId = parseInt(document.getElementById('modelo-marca').value);
    const nome = document.getElementById('modelo-nome').value.trim();
    await db.modelos.add({ marcaId, nome });
    document.getElementById('modelo-nome').value = '';
    alert("Modelo adicionado!");
    carregarMarcasModelos();
}

async function carregarMarcasModelos() {
    const marcas = await db.marcas.toArray();
    const modelos = await db.modelos.toArray();
    
    const htmlMarcas = '<option value="">Selecione...</option>' + marcas.map(m => `<option value="${m.id}">${m.nome}</option>`).join('');
    
    // Preencher selects
    if(document.getElementById('modelo-marca')) document.getElementById('modelo-marca').innerHTML = htmlMarcas;
    if(document.getElementById('os-marca')) document.getElementById('os-marca').innerHTML = htmlMarcas;
    
    // Select de peças (agrupado por marca)
    let htmlModelos = '<option value="">Selecione o Modelo...</option>';
    marcas.forEach(marca => {
        const mods = modelos.filter(m => m.marcaId === marca.id);
        if(mods.length > 0) {
            htmlModelos += `<optgroup label="${marca.nome}">`;
            mods.forEach(mod => htmlModelos += `<option value="${mod.id}">${mod.nome}</option>`);
            htmlModelos += `</optgroup>`;
        }
    });

    if(document.getElementById('peca-modelo')) document.getElementById('peca-modelo').innerHTML = htmlModelos;
    if(document.getElementById('peca-compativel')) document.getElementById('peca-compativel').innerHTML = htmlModelos;
}

/* =========================================
   MÓDULO: ESTOQUE E PEÇAS
   ========================================= */
async function salvarPeca(event) {
    event.preventDefault();
    const id = document.getElementById('peca-id').value;
    const nome = document.getElementById('peca-nome').value.trim();
    const categoria = document.getElementById('peca-categoria').value;
    const modeloId = parseInt(document.getElementById('peca-modelo').value);
    const estoque = parseInt(document.getElementById('peca-estoque').value);
    const custo = parseFloat(document.getElementById('peca-custo').value) || 0;
    const venda = parseFloat(document.getElementById('peca-venda').value) || 0;

    if(id) {
        await db.pecas.update(parseInt(id), { nome, categoria, modeloId, estoque, custo, venda });
        alert("Peça atualizada!");
    } else {
        const pecaId = await db.pecas.add({ nome, categoria, modeloId, estoque, custo, venda });
        
        // Salvar Compatibilidade
        const compativeis = Array.from(document.getElementById('peca-compativel').selectedOptions).map(opt => parseInt(opt.value));
        for(let mId of compativeis) {
            await db.compatibilidade.add({ pecaId, modeloId: mId });
        }
        alert("Peça cadastrada!");
    }

    cancelarEdicaoPeca();
    carregarPecas();
}

async function carregarPecas() {
    const pecas = await db.pecas.toArray();
    const modelos = await db.modelos.toArray();
    const div = document.getElementById('lista-pecas');

    if(pecas.length === 0) {
        div.innerHTML = '<p style="text-align:center; color:var(--text-muted);">Estoque vazio.</p>';
        return;
    }

    div.innerHTML = pecas.map(p => {
        const mod = modelos.find(m => m.id === p.modeloId);
        const corEstoque = p.estoque <= 2 ? 'var(--danger)' : 'var(--success)';
        return `
        <div class="list-item">
            <div class="list-item-info">
                <b>${p.nome}</b>
                <small>${p.categoria} | ${mod ? mod.nome : 'Universal'}</small>
                <small style="color:var(--primary-dark);">Custo: R$${p.custo.toFixed(2)} | Venda: R$${p.venda.toFixed(2)}</small>
            </div>
            <div style="text-align:right;">
                <div style="color:${corEstoque}; font-weight:bold; font-size:16px; margin-bottom:5px;">${p.estoque} un.</div>
                <button class="btn-secondary" style="width:auto; padding:4px 8px; font-size:12px; margin:0;" onclick="editarPeca(${p.id})">Editar</button>
            </div>
        </div>`;
    }).join('');
}

function filtrarPecas() {
    const termo = document.getElementById('filtro-pecas').value.toLowerCase();
    const itens = document.querySelectorAll('#lista-pecas .list-item');
    itens.forEach(item => {
        const texto = item.innerText.toLowerCase();
        item.style.display = texto.includes(termo) ? 'flex' : 'none';
    });
}

async function editarPeca(id) {
    const p = await db.pecas.get(id);
    document.getElementById('peca-id').value = p.id;
    document.getElementById('peca-nome').value = p.nome;
    document.getElementById('peca-categoria').value = p.categoria;
    document.getElementById('peca-modelo').value = p.modeloId;
    document.getElementById('peca-estoque').value = p.estoque;
    document.getElementById('peca-custo').value = p.custo;
    document.getElementById('peca-venda').value = p.venda;
    document.getElementById('btn-cancelar-peca').classList.remove('hidden');
    window.scrollTo(0, 0);
}

function cancelarEdicaoPeca() {
    document.getElementById('form-peca').reset();
    document.getElementById('peca-id').value = '';
    document.getElementById('btn-cancelar-peca').classList.add('hidden');
}

/* =========================================
   MÓDULO: ORDEM DE SERVIÇO (OS)
   ========================================= */
async function carregarSelectsOS() {
    const clientes = await db.clientes.toArray();
    const pecas = await db.pecas.toArray();

    document.getElementById('os-cliente').innerHTML = '<option value="">Selecione o Cliente...</option>' + 
        clientes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');
    
    document.getElementById('os-peca-id').innerHTML = '<option value="">Selecione a Peça...</option>' + 
        pecas.map(p => `<option value="${p.id}">${p.nome} (Estoque: ${p.estoque})</option>`).join('');
}

async function carregarModelosOS() {
    const marcaId = document.getElementById('os-marca').value;
    const selectModelo = document.getElementById('os-modelo');
    if(!marcaId) { selectModelo.innerHTML = '<option value="">Selecione...</option>'; return; }
    
    const modelos = await db.modelos.where('marcaId').equals(parseInt(marcaId)).toArray();
    selectModelo.innerHTML = '<option value="">Selecione...</option>' + modelos.map(m => `<option value="${m.id}">${m.nome}</option>`).join('');
}

function mudarTipoItem() {
    const tipo = document.getElementById('os-tipo-item').value;
    if(tipo === 'servico') {
        document.getElementById('div-item-servico').classList.remove('hidden');
        document.getElementById('div-item-peca').classList.add('hidden');
    } else {
        document.getElementById('div-item-servico').classList.add('hidden');
        document.getElementById('div-item-peca').classList.remove('hidden');
    }
}

async function preencherValorPeca() {
    const pecaId = document.getElementById('os-peca-id').value;
    const aviso = document.getElementById('aviso-estoque');
    if(!pecaId) { aviso.innerText = ''; return; }
    
    const peca = await db.pecas.get(parseInt(pecaId));
    if(peca.estoque <= 0) {
        aviso.innerText = "⚠️ Sem estoque! Será registrado na OS, mas não haverá baixa.";
    } else {
        aviso.innerText = '';
    }
}

async function adicionarItemOS() {
    const tipo = document.getElementById('os-tipo-item').value;
    
    if(tipo === 'servico') {
        const desc = document.getElementById('os-servico-desc').value.trim();
        const valor = parseFloat(document.getElementById('os-servico-valor').value) || 0;
        if(!desc || valor <= 0) return alert("Preencha a descrição e o valor do serviço.");
        
        osItens.push({ tipo: 'servico', descricao: desc, valor });
        document.getElementById('os-servico-desc').value = '';
        document.getElementById('os-servico-valor').value = '';
    } else {
        const pecaId = document.getElementById('os-peca-id').value;
        if(!pecaId) return alert("Selecione uma peça.");
        
        const peca = await db.pecas.get(parseInt(pecaId));
        osItens.push({ tipo: 'peca', refId: peca.id, descricao: peca.nome, valor: peca.venda });
    }
    renderizarItensOS();
}

function renderizarItensOS() {
    const div = document.getElementById('lista-itens-os');
    if(osItens.length === 0) { div.innerHTML = '<p style="text-align:center; color:var(--text-muted); font-size:12px;">Nenhum item adicionado.</p>'; calcularTotalOS(); return; }

    div.innerHTML = osItens.map((item, index) => `
        <div class="os-item">
            <span>${item.descricao}</span>
            <div>
                <span style="margin-right: 10px;">R$ ${item.valor.toFixed(2)}</span>
                <button type="button" class="btn-danger" style="padding: 2px 8px; width:auto; font-size:10px;" onclick="removerItemOS(${index})">X</button>
            </div>
        </div>
    `).join('');
    calcularTotalOS();
}

function removerItemOS(index) {
    osItens.splice(index, 1);
    renderizarItensOS();
}

function calcularTotalOS() {
    let subtotal = osItens.reduce((acc, item) => acc + item.valor, 0);
    const desconto = parseFloat(document.getElementById('os-desconto').value) || 0;
    const acrescimo = parseFloat(document.getElementById('os-acrescimo').value) || 0;
    const total = subtotal - desconto + acrescimo;
    
    document.getElementById('os-total-display').innerText = `R$ ${total.toFixed(2)}`;
}

function limparAssinatura() { if(signaturePad) signaturePad.clear(); }

async function salvarOSeGerarPDF() {
    // Validações
    const clienteId = document.getElementById('os-cliente').value;
    const modeloId = document.getElementById('os-modelo').value;
    if(!clienteId || !modeloId) return alert("Selecione o Cliente, a Marca e o Modelo do aparelho.");
    if(osItens.length === 0) return alert("Adicione pelo menos um item (serviço ou peça).");

    const dataEntrada = document.getElementById('os-data-entrada').value;
    const defeito = document.getElementById('os-defeito').value;
    const status = document.getElementById('os-status').value;
    const pagamento = document.getElementById('os-pagamento').value;
    const pago = document.getElementById('os-pago').checked;
    const desconto = parseFloat(document.getElementById('os-desconto').value) || 0;
    const acrescimo = parseFloat(document.getElementById('os-acrescimo').value) || 0;
    let subtotal = osItens.reduce((acc, item) => acc + item.valor, 0);
    const total = subtotal - desconto + acrescimo;

    // 1. Salvar no Banco
    const osId = await db.ordens.add({
        clienteId: parseInt(clienteId), modeloId: parseInt(modeloId), dataEntrada, defeito, status, pagamento, pago, total, itens: osItens
    });

    // 2. Baixa no Estoque
    for(let item of osItens) {
        if(item.tipo === 'peca') {
            const peca = await db.pecas.get(item.refId);
            if(peca && peca.estoque > 0) {
                await db.pecas.update(item.refId, { estoque: peca.estoque - 1 });
            }
        }
    }

    // 3. Gerar PDF
    await gerarPDF(clienteId, modeloId, defeito, status, pagamento, pago, dataEntrada, subtotal, desconto, acrescimo, total);

    if(confirm("OS Salva, Estoque atualizado e PDF Gerado!\nDeseja abrir uma nova OS?")) {
        document.getElementById('form-os').reset();
        osItens = [];
        renderizarItensOS();
        limparAssinatura();
        carregarSelectsOS();
        document.getElementById('os-data-entrada').value = new Date().toISOString().split('T')[0];
        window.scrollTo(0, 0);
    }
}

/* =========================================
   GERADOR DE PDF (JSPDF)
   ========================================= */
async function gerarPDF(clienteId, modeloId, defeito, status, pagamento, pago, dataEntrada, subtotal, desconto, acrescimo, total) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    // Buscar dados relacionados
    const cliente = await db.clientes.get(parseInt(clienteId));
    const modelo = await db.modelos.get(parseInt(modeloId));
    const marca = await db.marcas.get(modelo.marcaId);

    // --- CABEÇALHO ---
    doc.setFont("helvetica", "bold"); doc.setFontSize(24); doc.setTextColor(0, 119, 182);
    doc.text("SAMTECH", 105, 20, null, null, "center");
    
    doc.setFontSize(10); doc.setTextColor(50, 50, 50); doc.setFont("helvetica", "normal");
    doc.text("Manutenção em Celulares - (24) 992934094", 105, 26, null, null, "center");
    doc.line(15, 30, 195, 30);

    // --- DADOS DO CLIENTE ---
    doc.setFontSize(10);
    doc.text(`Data: ${dataEntrada.split('-').reverse().join('/')}`, 15, 40);
    doc.text(`Cliente: ${cliente.nome}`, 15, 46);
    doc.text(`Contato: ${cliente.contato}`, 15, 52);
    doc.text(`Aparelho: ${marca.nome} ${modelo.nome}`, 15, 58);
    
    // Quebra de linha no defeito, caso seja muito longo
    const splitDefeito = doc.splitTextToSize(`Defeito: ${defeito || 'Não informado'}`, 180);
    doc.text(splitDefeito, 15, 64);
    
    let y = 64 + (splitDefeito.length * 5) + 5;
    
    doc.text(`Status: ${status}`, 15, y); 
    doc.text(`Pagamento: ${pagamento} ${pago ? '(PAGO)' : '(PENDENTE)'}`, 120, y);
    
    y += 10;
    doc.line(15, y, 195, y); y += 8;

    // --- ITENS ---
    doc.setFont("helvetica", "bold");
    doc.text("Descrição", 15, y);
    doc.text("Valor", 170, y);
    doc.setFont("helvetica", "normal");
    y += 6; doc.line(15, y, 195, y); y += 6;

    osItens.forEach(item => {
        doc.text(item.descricao, 15, y);
        doc.text(item.valor.toFixed(2), 170, y);
        y += 6;
    });

    // --- TOTAIS ---
    y += 2; doc.line(15, y, 195, y); y += 8;
    
    const printRight = (text, yPos) => doc.text(text, 195, yPos, null, null, "right");

    printRight(`Subtotal: R$ ${subtotal.toFixed(2)}`, y); y += 6;
    if(desconto > 0) { printRight(`Desconto: -R$ ${desconto.toFixed(2)}`, y); y += 6; }
    if(acrescimo > 0) { printRight(`Acréscimo: +R$ ${acrescimo.toFixed(2)}`, y); y += 6; }
    
    doc.setFontSize(14); doc.setFont("helvetica", "bold");
    printRight(`TOTAL: R$ ${total.toFixed(2)}`, y);
    doc.setFont("helvetica", "normal");

    // --- ASSINATURA ---
    y += 25;
    doc.setFontSize(10);
    doc.text("_________________________________________________________", 45, y+20);
    doc.text("Assinatura do Cliente", 85, y+25);
    
    if(signaturePad && !signaturePad.isEmpty()) {
        doc.addImage(signaturePad.toDataURL('image/png'), 'PNG', 55, y, 80, 25);
    }

    // --- GARANTIA E VERSÍCULO (Rodapé) ---
    y += 45;
    doc.setFontSize(8); doc.setTextColor(100, 100, 100);
    doc.text("Garantia: Oferecemos 3 meses por serviços sem cobrir danos a tela e aparelhos abertos por terceiros.", 105, y, null, null, "center");
    
    y += 10;
    doc.setTextColor(0, 119, 182); doc.setFont("helvetica", "italic");
    doc.text('"O meu Deus suprirá todas as vossas necessidades segundo as suas riquezas em glória, em Cristo Jesus."', 105, y, null, null, "center");
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.text("Filipenses 4:19", 105, y, null, null, "center");

    // Salvar
    doc.save(`OS_${cliente.nome.replace(/\s/g, '_')}.pdf`);
}

/* =========================================
   RELATÓRIOS
   ========================================= */
async function gerarRelatorio() {
    const ordens = await db.ordens.toArray();
    const pecas = await db.pecas.toArray();

    // 1. Faturamento
    const pagas = ordens.filter(o => o.pago);
    const faturamento = pagas.reduce((acc, o) => acc + o.total, 0);

    // 2. Lista de Compras (Estoque Baixo)
    const estoqueBaixo = pecas.filter(p => p.estoque <= 2);
    document.getElementById('rel-compras').innerHTML = estoqueBaixo.map(p => `
        <div class="list-item" style="color:var(--danger);">
            <b>${p.nome}</b> <span>Restam: ${p.estoque}</span>
        </div>
    `).join('') || '<p style="color:var(--success);">Estoque saudável.</p>';

    // 3. Demanda (Simples - apenas contagem)
    document.getElementById('rel-servicos').innerHTML = `
        <div style="text-align:center; padding: 20px;">
            <h3 style="font-size: 24px; color: var(--primary-dark);">R$ ${faturamento.toFixed(2)}</h3>
            <p>Faturamento Total (OS Pagas)</p>
            <hr style="margin: 10px 0; border: 0; border-top: 1px solid var(--border-color);">
            <p>Total de OS: <b>${ordens.length}</b></p>
            <p>OS Concluídas/Pagas: <b>${pagas.length}</b></p>
        </div>
    `;
}

/* =========================================
   MODAIS E BACKUP
   ========================================= */
function abrirModal(id) { document.getElementById(id).classList.remove('hidden'); }
function fecharModal(id) { document.getElementById(id).classList.add('hidden'); }

async function exportarBackup() {
    const data = {};
    for (let table of db.tables) {
        data[table.name] = await table.toArray();
    }
    const blob = new Blob([JSON.stringify(data)], {type: "application/json"});
    const a = document.createElement('a'); 
    a.href = URL.createObjectURL(blob);
    a.download = `SamTech_Backup_${new Date().toISOString().split('T')[0]}.json`; 
    a.click();
}

async function importarBackup(event) {
    const file = event.target.files[0]; 
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if(confirm("⚠️ Isso apagará todos os dados atuais e restaurará o backup. Continuar?")) {
                for (let table of db.tables) {
                    await table.clear();
                    if (data[table.name]) await table.bulkAdd(data[table.name]);
                }
                alert("Backup restaurado com sucesso!");
                location.reload();
            }
        } catch(err) {
            alert("Erro: Arquivo inválido.");
        }
    };
    reader.readAsText(file);
}
