// ==========================================
// BANCO DE DADOS COMPLETO
// ==========================================
const db = new Dexie('SamTechDB_Full');
db.version(1).stores({
    clientes: '++id, nome, contato, endereco',
    marcas: '++id, nome',
    modelos: '++id, marcaId, nome',
    pecas: '++id, nome, modeloId, estoque, precoCusto, precoVenda',
    compatibilidade: '++id, pecaId, modeloId',
    ordens: '++id, clienteId, status, pago, dataEntrada, total'
});

let itensOS = [];
let signaturePad;

// ==========================================
// NAVEGAÇÃO
// ==========================================
function mudarAba(abaId, btn) {
    document.querySelectorAll('.container').forEach(c => c.classList.add('hidden'));
    document.getElementById(abaId).classList.remove('hidden');
    document.querySelectorAll('.nav-bar button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    if(abaId === 'tela-clientes') carregarClientes();
    if(abaId === 'tela-estoque') { carregarMarcasModelos(); carregarEstoque(); }
    if(abaId === 'tela-os') carregarSelectsOS();
    if(abaId === 'tela-relatorios') carregarRelatorios();
}

window.onload = async () => {
    const canvas = document.getElementById('assinatura-canvas');
    if(canvas) {
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        canvas.width = canvas.offsetWidth * ratio;
        canvas.height = canvas.offsetHeight * ratio;
        canvas.getContext("2d").scale(ratio, ratio);
        signaturePad = new SignaturePad(canvas, { backgroundColor: 'rgba(255,255,255,0)' });
    }
    document.getElementById('os-data-entrada').value = new Date().toISOString().split('T')[0];
};

// ==========================================
// CLIENTES
// ==========================================
async function salvarCliente() {
    const nome = document.getElementById('cli-nome').value.trim();
    const contato = document.getElementById('cli-contato').value.trim();
    const endereco = document.getElementById('cli-endereco').value.trim();
    if(!nome || !contato) return alert("Nome e Contato são obrigatórios!");
    await db.clientes.add({ nome, contato, endereco });
    document.getElementById('cli-nome').value = ''; document.getElementById('cli-contato').value = ''; document.getElementById('cli-endereco').value = '';
    alert("Cliente salvo!"); carregarClientes();
}

async function carregarClientes() {
    const clientes = await db.clientes.toArray();
    document.getElementById('lista-clientes').innerHTML = clientes.map(c => `<div style="border-bottom: 1px solid #ddd; padding: 10px 0;"><b>${c.nome}</b><br><small>📞 ${c.contato}</small></div>`).join('') || '<p>Nenhum cliente.</p>';
}

// ==========================================
// MARCAS E MODELOS
// ==========================================
async function salvarMarca() {
    const nome = document.getElementById('marca-nome').value.trim();
    if(!nome) return;
    await db.marcas.add({ nome });
    document.getElementById('marca-nome').value = '';
    carregarMarcasModelos();
}

async function salvarModelo() {
    const marcaId = document.getElementById('select-marca-modelo').value;
    const nome = document.getElementById('modelo-nome').value.trim();
    if(!marcaId || !nome) return alert("Selecione a marca e digite o modelo.");
    await db.modelos.add({ marcaId: parseInt(marcaId), nome });
    document.getElementById('modelo-nome').value = '';
    alert("Modelo salvo!"); carregarMarcasModelos();
}

async function carregarMarcasModelos() {
    const marcas = await db.marcas.toArray();
    const modelos = await db.modelos.toArray();
    
    // Select da tela de cadastro
    document.getElementById('select-marca-modelo').innerHTML = '<option value="">Selecione a Marca...</option>' + marcas.map(m => `<option value="${m.id}">${m.nome}</option>`).join('');
    
    // Select de peças
    let htmlModelos = '<option value="">Selecione o Modelo...</option>';
    marcas.forEach(marca => {
        const modsMarca = modelos.filter(mod => mod.marcaId === marca.id);
        if(modsMarca.length > 0) {
            htmlModelos += `<optgroup label="${marca.nome}">`;
            modsMarca.forEach(mod => htmlModelos += `<option value="${mod.id}">${mod.nome}</option>`);
            htmlModelos += `</optgroup>`;
        }
    });
    document.getElementById('peca-modelo').innerHTML = htmlModelos;
    document.getElementById('peca-compativel').innerHTML = htmlModelos;
}

// ==========================================
// ESTOQUE
// ==========================================
async function salvarPeca() {
    const nome = document.getElementById('peca-nome').value.trim();
    const modeloId = document.getElementById('peca-modelo').value;
    const estoque = parseInt(document.getElementById('peca-qtd').value) || 0;
    const custo = parseFloat(document.getElementById('peca-custo').value) || 0;
    const venda = parseFloat(document.getElementById('peca-venda').value) || 0;

    if(!nome || !modeloId) return alert("Nome e Modelo são obrigatórios!");

    // Salva a peça
    const pecaId = await db.pecas.add({ nome, modeloId: parseInt(modeloId), estoque, precoCusto: custo, precoVenda: venda });
    
    // Salva compatibilidade múltipla
    const compativeis = Array.from(document.getElementById('peca-compativel').selectedOptions).map(opt => parseInt(opt.value));
    for(let modId of compativeis) {
        await db.compatibilidade.add({ pecaId, modeloId: modId });
    }

    document.getElementById('peca-nome').value = ''; document.getElementById('peca-qtd').value = '1'; document.getElementById('peca-custo').value = ''; document.getElementById('peca-venda').value = '';
    alert("Peça salva!"); carregarEstoque();
}

async function carregarEstoque() {
    const pecas = await db.pecas.toArray();
    const modelos = await db.modelos.toArray();
    
    document.getElementById('lista-pecas').innerHTML = pecas.map(p => {
        const mod = modelos.find(m => m.id === p.modeloId);
        return `<div style="border-bottom: 1px solid #ddd; padding: 10px 0; display:flex; justify-content:space-between;">
            <div><b>${p.nome}</b><br><small>${mod ? mod.nome : '?'} | Venda: R$ ${p.precoVenda.toFixed(2)}</small></div>
            <div style="color: ${p.estoque <= 2 ? '#dc3545' : '#28a745'}; font-weight: bold; font-size: 18px; background: var(--bg-color); padding: 5px 10px;">${p.estoque} un.</div>
        </div>`;
    }).join('') || '<p>Estoque vazio.</p>';
}

// ==========================================
// ORDEM DE SERVIÇO (OS)
// ==========================================
async function carregarSelectsOS() {
    const clientes = await db.clientes.toArray();
    const marcas = await db.marcas.toArray();
    const pecas = await db.pecas.toArray();

    document.getElementById('os-cliente').innerHTML = '<option value="">Cliente...</option>' + clientes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');
    
    let htmlMarcas = '<option value="">Marca...</option>';
    marcas.forEach(m => htmlMarcas += `<option value="${m.id}">${m.nome}</option>`);
    document.getElementById('os-marca').innerHTML = htmlMarcas;

    document.getElementById('os-peca-id').innerHTML = '<option value="">Peça...</option>' + pecas.map(p => `<option value="${p.id}">${p.nome} (Estoque: ${p.estoque})</option>`).join('');
}

async function carregarModelosOS() {
    const marcaId = document.getElementById('os-marca').value;
    if(!marcaId) return document.getElementById('os-modelo').innerHTML = '<option value="">Modelo...</option>';
    
    const modelos = await db.modelos.where('marcaId').equals(parseInt(marcaId)).toArray();
    document.getElementById('os-modelo').innerHTML = '<option value="">Modelo...</option>' + modelos.map(m => `<option value="${m.id}">${m.nome}</option>`).join('');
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
    if(!pecaId) return;
    const peca = await db.pecas.get(parseInt(pecaId));
    const aviso = document.getElementById('aviso-estoque');
    if(peca.estoque <= 0) {
        aviso.innerText = "⚠️ Sem estoque! O serviço será registrado, mas não baixará do estoque.";
    } else {
        aviso.innerText = "";
    }
}

async function adicionarItemOS() {
    const tipo = document.getElementById('os-tipo-item').value;
    
    if(tipo === 'servico') {
        const desc = document.getElementById('os-item-desc').value.trim();
        const valor = parseFloat(document.getElementById('os-item-valor').value) || 0;
        if(!desc || valor <= 0) return alert("Preencha descrição e valor.");
        itensOS.push({ tipo: 'servico', desc, valor });
        document.getElementById('os-item-desc').value = ''; document.getElementById('os-item-valor').value = '';
    } else {
        const pecaId = document.getElementById('os-peca-id').value;
        if(!pecaId) return alert("Selecione uma peça.");
        const peca = await db.pecas.get(parseInt(pecaId));
        itensOS.push({ tipo: 'peca', pecaId: peca.id, desc: peca.nome, valor: peca.precoVenda });
    }
    
    atualizarTabelaOS();
}

function atualizarTabelaOS() {
    const div = document.getElementById('lista-itens-os');
    let total = 0;
    if(itensOS.length === 0) { div.innerHTML = '<p style="text-align:center; font-size:12px;">Nenhum item.</p>'; return; }

    div.innerHTML = itensOS.map((item, index) => {
        total += item.valor;
        return `<div style="display:flex; justify-content:space-between; border-bottom:1px dashed #ccc; padding:5px 0;">
            <span>${item.desc}</span>
            <span>R$ ${item.valor.toFixed(2)} <button onclick="removerItemOS(${index})" style="background:#dc3545; width:auto; padding:2px 8px; margin:0; font-size:10px;">X</button></span>
        </div>`;
    }).join('') + `<div style="text-align:right; font-weight:bold; margin-top:10px;">Total: R$ ${total.toFixed(2)}</div>`;
}

function removerItemOS(index) { itensOS.splice(index, 1); atualizarTabelaOS(); }
function limparAssinatura() { if(signaturePad) signaturePad.clear(); }

async function salvarOSeGerarPDF() {
    const clienteId = document.getElementById('os-cliente').value;
    const marcaId = document.getElementById('os-marca').value;
    const modeloId = document.getElementById('os-modelo').value;
    const defeito = document.getElementById('os-defeito').value;
    const status = document.getElementById('os-status').value;
    const pago = document.getElementById('os-pago').checked;
    const dataEntrada = document.getElementById('os-data-entrada').value;

    if(!clienteId || !modeloId || itensOS.length === 0) return alert("Preencha cliente, modelo e adicione itens.");

    const desconto = parseFloat(document.getElementById('os-desconto').value) || 0;
    const acrescimo = parseFloat(document.getElementById('os-acrescimo').value) || 0;
    let subtotal = itensOS.reduce((acc, item) => acc + item.valor, 0);
    const totalFinal = subtotal - desconto + acrescimo;

    // 1. Salvar no Banco de Dados
    const osId = await db.ordens.add({
        clienteId: parseInt(clienteId), modeloId: parseInt(modeloId), defeito, status, pago, dataEntrada, total: totalFinal, desconto, acrescimo, itens: itensOS
    });

    // 2. Baixa Automática de Estoque
    for(let item of itensOS) {
        if(item.tipo === 'peca') {
            const peca = await db.pecas.get(item.pecaId);
            if(peca.estoque > 0) {
                await db.pecas.update(item.pecaId, { estoque: peca.estoque - 1 });
            }
        }
    }

    // 3. Gerar PDF
    await gerarPDF(clienteId, marcaId, modeloId, defeito, status, pago, dataEntrada, desconto, acrescimo, subtotal, totalFinal);
    
    if(confirm("OS Salva e PDF Gerado! Deseja limpar a tela?")) location.reload();
}

// ==========================================
// GERADOR DE PDF
// ==========================================
async function gerarPDF(clienteId, marcaId, modeloId, defeito, status, pago, dataEntrada, desconto, acrescimo, subtotal, totalFinal) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    const cliente = await db.clientes.get(parseInt(clienteId));
    const marca = await db.marcas.get(parseInt(marcaId));
    const modelo = await db.modelos.get(parseInt(modeloId));

    doc.setFont("helvetica", "bold"); doc.setFontSize(24); doc.setTextColor(0, 119, 182);
    doc.text("SAMTECH", 105, 20, null, null, "center");
    doc.setFontSize(10); doc.setTextColor(0, 0, 0);
    doc.text("Manutenção em Celulares - (24) 992934094", 105, 26, null, null, "center");
    doc.line(15, 30, 195, 30);

    doc.setFontSize(10);
    doc.text(`Data Entrada: ${dataEntrada.split('-').reverse().join('/')}`, 15, 40);
    doc.text(`Cliente: ${cliente.nome} (${cliente.contato})`, 15, 46);
    doc.text(`Aparelho: ${marca.nome} ${modelo.nome}`, 15, 52);
    doc.text(`Defeito: ${defeito}`, 15, 58);
    doc.text(`Status: ${status} ${pago ? '(PAGO)' : '(PENDENTE)'}`, 15, 64);

    let y = 75;
    doc.line(15, y, 195, y); y += 8;
    itensOS.forEach(i => {
        doc.text(i.desc, 15, y); doc.text(i.valor.toFixed(2), 160, y); y += 7;
    });
    doc.line(15, y, 195, y); y += 8;
    doc.text(`Subtotal: R$ ${subtotal.toFixed(2)}`, 140, y); y += 6;
    if(desconto > 0) { doc.text(`Desconto: -R$ ${desconto.toFixed(2)}`, 140, y); y += 6; }
    if(acrescimo > 0) { doc.text(`Acréscimo: +R$ ${acrescimo.toFixed(2)}`, 140, y); y += 6; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(14);
    doc.text(`TOTAL: R$ ${totalFinal.toFixed(2)}`, 130, y);
    
    y += 25; doc.setFontSize(10); doc.setFont("helvetica", "normal");
    doc.text("_________________________________________________________", 45, y+20);
    doc.text("Assinatura do Cliente", 85, y+25);
    
    if(signaturePad && !signaturePad.isEmpty()) {
        doc.addImage(signaturePad.toDataURL('image/png'), 'PNG', 55, y, 80, 25);
    }

    y += 45; doc.setFontSize(8); doc.setTextColor(100, 100, 100);
    doc.text("Garantia: Oferecemos 3 meses por serviços sem cobrir danos a tela e aparelhos abertos por terceiros.", 105, y, null, null, "center");
    y += 10; doc.setTextColor(0, 119, 182); doc.setFont("helvetica", "italic"); doc.setFontSize(9);
    doc.text("\"O meu Deus suprirá todas as vossas necessidades segundo as suas riquezas em glória, em Cristo Jesus.\"", 105, y, null, null, "center");
    doc.text("Filipenses 4:19", 105, y+5, null, null, "center");

    doc.save(`OS_${cliente.nome.replace(/\s/g, '')}.pdf`);
}

// ==========================================
// RELATÓRIOS
// ==========================================
async function carregarRelatorios() {
    // Lista de Compras
    const pecas = await db.pecas.toArray();
    const baixas = pecas.filter(p => p.estoque <= 2);
    document.getElementById('lista-compras').innerHTML = baixas.map(p => `<div style="color:#dc3545; padding: 5px 0; border-bottom:1px solid #eee;">⚠️ <b>${p.nome}</b> - Restam apenas ${p.estoque}</div>`).join('') || '<p style="color:#28a745;">Estoque saudável.</p>';

    // Demanda (Faturamento)
    const ordens = await db.ordens.toArray();
    const pagas = ordens.filter(o => o.pago);
    let faturamento = pagas.reduce((acc, o) => acc + o.total, 0);
    document.getElementById('lista-demanda').innerHTML = `<h3>Total Faturado: R$ ${faturamento.toFixed(2)}</h3><p>Serviços pagos: ${pagas.length}</p>`;
}

// ==========================================
// BACKUP
// ==========================================
async function exportarBackup() {
    const data = {};
    for (let table of db.tables) data[table.name] = await table.toArray();
    const blob = new Blob([JSON.stringify(data)], {type: "application/json"});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `SamTech_Backup_${new Date().toISOString().split('T')[0]}.json`; a.click();
}

async function importarBackup(event) {
    const file = event.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
        const data = JSON.parse(e.target.result);
        if(confirm("Isso apagará os dados e restaurará o backup. Continuar?")) {
            for (let table of db.tables) {
                await table.clear();
                if (data[table.name]) await table.bulkAdd(data[table.name]);
            }
            alert("Restaurado!"); location.reload();
        }
    };
    reader.readAsText(file);
}
