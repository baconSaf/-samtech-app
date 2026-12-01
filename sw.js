// ==========================================
// 1. CONFIGURAÇÃO DO BANCO DE DADOS (IndexedDB)
// ==========================================
const db = new Dexie('SamTechDB');
db.version(1).stores({
    clientes: '++id, nome, contato, endereco',
    pecas: '++id, nome, estoque, precoCusto, precoVenda'
});

// ==========================================
// 2. NAVEGAÇÃO DE TELAS
// ==========================================
function mudarAba(abaId, btn) {
    // Esconde todas as telas
    document.querySelectorAll('.container').forEach(c => c.classList.add('hidden'));
    // Mostra a tela clicada
    document.getElementById(abaId).classList.remove('hidden');
    
    // Atualiza a cor do botão do menu
    document.querySelectorAll('.nav-bar button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Carrega os dados específicos de cada tela ao abrir
    if(abaId === 'tela-clientes') carregarClientes();
    if(abaId === 'tela-estoque') carregarEstoque();
    if(abaId === 'tela-os') carregarClientesSelect();
}

// ==========================================
// 3. LÓGICA DE CLIENTES
// ==========================================
async function salvarCliente() {
    const nome = document.getElementById('cli-nome').value.trim();
    const contato = document.getElementById('cli-contato').value.trim();
    const endereco = document.getElementById('cli-endereco').value.trim();

    if(!nome || !contato) return alert("Nome e Contato são obrigatórios!");

    await db.clientes.add({ nome, contato, endereco });
    
    // Limpa o formulário
    document.getElementById('cli-nome').value = '';
    document.getElementById('cli-contato').value = '';
    document.getElementById('cli-endereco').value = '';
    
    alert("Cliente salvo com sucesso!");
    carregarClientes();
}

async function carregarClientes() {
    const clientes = await db.clientes.toArray();
    const div = document.getElementById('lista-clientes');
    
    if(clientes.length === 0) {
        div.innerHTML = '<p style="font-size: 14px; color: #666;">Nenhum cliente cadastrado ainda.</p>';
        return;
    }

    div.innerHTML = clientes.map(c => `
        <div style="border-bottom: 1px solid #ddd; padding: 10px 0;">
            <b>${c.nome}</b><br>
            <small>📞 ${c.contato}</small>
            ${c.endereco ? `<br><small>📍 ${c.endereco}</small>` : ''}
        </div>
    `).join('');
}

// ==========================================
// 4. LÓGICA DE ESTOQUE
// ==========================================
async function salvarPeca() {
    const nome = document.getElementById('peca-nome').value.trim();
    const estoque = parseInt(document.getElementById('peca-qtd').value) || 0;
    const precoCusto = parseFloat(document.getElementById('peca-custo').value) || 0;
    const precoVenda = parseFloat(document.getElementById('peca-venda').value) || 0;

    if(!nome) return alert("O nome da peça é obrigatório!");

    await db.pecas.add({ nome, estoque, precoCusto, precoVenda });
    
    document.getElementById('peca-nome').value = '';
    document.getElementById('peca-qtd').value = '1';
    document.getElementById('peca-custo').value = '';
    document.getElementById('peca-venda').value = '';
    
    alert("Peça salva no estoque!");
    carregarEstoque();
}

async function carregarEstoque() {
    const pecas = await db.pecas.toArray();
    const div = document.getElementById('lista-pecas');
    
    if(pecas.length === 0) {
        div.innerHTML = '<p style="font-size: 14px; color: #666;">Nenhuma peça cadastrada.</p>';
        return;
    }

    div.innerHTML = pecas.map(p => `
        <div style="border-bottom: 1px solid #ddd; padding: 10px 0; display:flex; justify-content:space-between; align-items:center;">
            <div>
                <b>${p.nome}</b><br>
                <small style="color: #666;">Custo: R$ ${p.precoCusto.toFixed(2)} | Venda: R$ ${p.precoVenda.toFixed(2)}</small>
            </div>
            <div style="color: ${p.estoque <= 2 ? '#dc3545' : '#28a745'}; font-weight: bold; font-size: 18px; background: var(--bg-color); padding: 5px 10px; border-radius: 5px;">
                ${p.estoque} un.
            </div>
        </div>
    `).join('');
}

// ==========================================
// 5. LÓGICA DA ORDEM DE SERVIÇO (OS)
// ==========================================
let itensOS = []; // Array que guarda os itens adicionados na OS atual
let signaturePad; // Variável global para a assinatura

// Inicia a tela de assinatura quando o app carrega
window.onload = async () => {
    const canvas = document.getElementById('assinatura-canvas');
    if(canvas) {
        // Ajusta a resolução do canvas para não ficar embaçado
        const ratio =  Math.max(window.devicePixelRatio || 1, 1);
        canvas.width = canvas.offsetWidth * ratio;
        canvas.height = canvas.offsetHeight * ratio;
        canvas.getContext("2d").scale(ratio, ratio);
        
        signaturePad = new SignaturePad(canvas, { 
            backgroundColor: 'rgba(255, 255, 255, 0)',
            penColor: 'rgb(0, 0, 0)'
        });
    }
};

async function carregarClientesSelect() {
    const clientes = await db.clientes.toArray();
    const select = document.getElementById('os-cliente');
    
    select.innerHTML = '<option value="">Selecione um cliente...</option>' + 
        clientes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');
}

function adicionarItemOS() {
    const desc = document.getElementById('os-item-desc').value.trim();
    const valor = parseFloat(document.getElementById('os-item-valor').value) || 0;

    if(!desc || valor <= 0) return alert("Preencha a descrição e um valor válido.");

    itensOS.push({ desc, valor });
    
    // Limpa os campos
    document.getElementById('os-item-desc').value = '';
    document.getElementById('os-item-valor').value = '';
    
    atualizarTabelaOS();
}

function atualizarTabelaOS() {
    const div = document.getElementById('lista-itens-os');
    let total = 0;
    
    if(itensOS.length === 0) {
        div.innerHTML = '<p style="font-size: 13px; color: #666; text-align: center;">Nenhum item adicionado.</p>';
        return;
    }

    let html = itensOS.map((item, index) => {
        total += item.valor;
        return `<div style="display:flex; justify-content:space-between; margin-bottom:8px; border-bottom: 1px dashed #ccc; padding-bottom: 5px;">
            <span>${item.desc}</span>
            <span>
                R$ ${item.valor.toFixed(2)} 
                <button onclick="removerItemOS(${index})" style="background:#dc3545; padding:2px 8px; width:auto; margin:0 0 0 10px; font-size:12px; border-radius:3px;">X</button>
            </span>
        </div>`;
    }).join('');

    html += `<div style="text-align:right; font-weight:bold; font-size:16px; margin-top:10px; color: var(--primary-dark);">Subtotal: R$ ${total.toFixed(2)}</div>`;
    div.innerHTML = html;
}

function removerItemOS(index) {
    itensOS.splice(index, 1);
    atualizarTabelaOS();
}

function limparAssinatura() {
    if(signaturePad) signaturePad.clear();
}

// ==========================================
// 6. GERADOR DE PDF (Com Assinatura, Garantia e Versículo)
// ==========================================
async function gerarPDF() {
    if(itensOS.length === 0) return alert("Adicione pelo menos um item (mão de obra ou peça) para gerar a OS.");
    
    const clienteId = document.getElementById('os-cliente').value;
    if(!clienteId) return alert("Selecione um cliente!");

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    // Pega os dados
    const aparelho = document.getElementById('os-aparelho').value.trim() || 'Não informado';
    const defeito = document.getElementById('os-defeito').value.trim() || 'Não informado';
    const desconto = parseFloat(document.getElementById('os-desconto').value) || 0;
    const acrescimo = parseFloat(document.getElementById('os-acrescimo').value) || 0;
    const pago = document.getElementById('os-pago').checked;

    const cliente = await db.clientes.get(parseInt(clienteId));

    // --- CABEÇALHO ---
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.setTextColor(0, 119, 182); // Azul SamTech
    doc.text("SAMTECH", 105, 20, null, null, "center");
    
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("Manutenção em Celulares", 105, 26, null, null, "center");
    doc.setFont("helvetica", "normal");
    doc.text("Contato: (24) 992934094", 105, 31, null, null, "center");
    doc.line(15, 35, 195, 35); // Linha divisória

    // --- DADOS DO CLIENTE E APARELHO ---
    doc.setFontSize(11);
    doc.text(`Data: ${new Date().toLocaleDateString()}`, 15, 45);
    doc.text(`Cliente: ${cliente.nome}`, 15, 52);
    doc.text(`Contato: ${cliente.contato}`, 15, 59);
    doc.text(`Aparelho: ${aparelho}`, 15, 66);
    doc.text(`Defeito Relatado: ${defeito}`, 15, 73);

    // --- TABELA DE ITENS ---
    let y = 85;
    doc.setFont("helvetica", "bold");
    doc.text("Descrição dos Serviços/Peças", 15, y);
    doc.text("Valor (R$)", 160, y);
    doc.line(15, y+2, 195, y+2);
    doc.setFont("helvetica", "normal");
    y += 10;

    let subtotal = 0;
    itensOS.forEach(item => {
        // Se o texto for muito longo, quebra a linha (limitado a 60 caracteres por linha)
        const linhas = doc.splitTextToSize(item.desc, 130);
        doc.text(linhas, 15, y);
        doc.text(item.valor.toFixed(2), 160, y);
        subtotal += item.valor;
        y += (linhas.length * 6) + 2; // Pula linha baseado no tamanho do texto
    });

    // --- TOTAIS E DESCONTOS ---
    y += 5;
    doc.line(15, y, 195, y);
    y += 10;
    
    doc.text(`Subtotal:`, 140, y);
    doc.text(`R$ ${subtotal.toFixed(2)}`, 165, y);
    y += 8;
    
    if(desconto > 0) { 
        doc.text(`Desconto:`, 140, y); 
        doc.text(`-R$ ${desconto.toFixed(2)}`, 165, y); 
        y += 8; 
    }
    if(acrescimo > 0) { 
        doc.text(`Acréscimo:`, 140, y); 
        doc.text(`+R$ ${acrescimo.toFixed(2)}`, 165, y); 
        y += 8; 
    }
    
    const totalFinal = subtotal - desconto + acrescimo;
    
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`TOTAL:`, 135, y);
    doc.text(`R$ ${totalFinal.toFixed(2)}`, 160, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);

    if(pago) {
        doc.setTextColor(0, 150, 0); // Verde
        doc.setFont("helvetica", "bold");
        doc.text("*** SERVIÇO PAGO ***", 15, y);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(0, 0, 0); // Volta pro preto
    }

    // --- ASSINATURA ---
    y += 25;
    doc.text("_________________________________________________________", 45, y+20);
    doc.text("Assinatura do Cliente", 85, y+25);
    
    if(signaturePad && !signaturePad.isEmpty()) {
        const imgData = signaturePad.toDataURL('image/png');
        doc.addImage(imgData, 'PNG', 55, y, 80, 25); // Coloca a imagem logo acima da linha
    }

    // --- GARANTIA E VERSÍCULO ---
    y += 40;
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100); // Cinza
    doc.text("Garantia: Oferecemos 3 meses por serviços sem cobrir danos a tela", 105, y, null, null, "center");
    doc.text("e aparelhos abertos por terceiros.", 105, y + 5, null, null, "center");

    y += 15;
    doc.setTextColor(0, 119, 182); // Azul
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10);
    doc.text("\"O meu Deus suprirá todas as vossas necessidades segundo as suas", 105, y, null, null, "center");
    doc.text("riquezas em glória, em Cristo Jesus.\"", 105, y + 5, null, null, "center");
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("Filipenses 4:19", 105, y + 10, null, null, "center");

    // Salva e abre o PDF no celular
    doc.save(`SamTech_OS_${cliente.nome.replace(/\s/g, '')}.pdf`);
    
    // Pergunta se quer limpar a tela para a próxima OS
    if(confirm("PDF Gerado com sucesso! Deseja limpar o formulário para começar uma nova OS?")) {
        location.reload();
    }
}

// ==========================================
// 7. BACKUP E RESTAURAÇÃO
// ==========================================
async function exportarBackup() {
    const data = {};
    // Pega os dados de todas as tabelas do banco
    for (let table of db.tables) {
        data[table.name] = await table.toArray();
    }
    
    const blob = new Blob([JSON.stringify(data)], {type: "application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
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
            if(confirm("ATENÇÃO: Isso apagará os dados atuais e restaurará o backup. Deseja continuar?")) {
                // Limpa e repopula o banco
                for (let table of db.tables) {
                    await table.clear();
                    if (data[table.name] && data[table.name].length > 0) {
                        await table.bulkAdd(data[table.name]);
                    }
                }
                alert("Backup restaurado com sucesso!");
                location.reload();
            }
        } catch(err) {
            alert("Erro ao ler o arquivo de backup. Verifique se é um arquivo .json válido.");
        }
    };
    reader.readAsText(file);
}
