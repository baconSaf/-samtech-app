// ==========================================
// 1. CONFIGURAÇÃO DO BANCO DE DADOS (INDEXEDDB)
// ==========================================
const db = new Dexie('SamTechDB');
db.version(1).stores({
    clientes: '++id, nome, contato, endereco',
    marcas: '++id, nome',
    modelos: '++id, marcaId, nome',
    variantes: '++id, modeloId, nome',
    categorias: '++id, nome',
    pecas: '++id, nome, categoriaId, estoque, precoCusto, precoVenda',
    compatibilidade: '++id, pecaId, varianteId',
    servicos: '++id, nome, precoBase',
    ordens: '++id, clienteId, varianteId, status, pago, dataEntrada, total'
});

// ==========================================
// 2. INICIALIZAÇÃO E DADOS PADRÃO
// ==========================================
window.onload = async () => {
    await popularBancoInicial();
    console.log("SamTech App iniciado.");
};

async function popularBancoInicial() {
    const countMarcas = await db.marcas.count();
    if (countMarcas === 0) {
        await db.marcas.bulkAdd([{nome: 'Apple'}, {nome: 'Samsung'}, {nome: 'Motorola'}, {nome: 'Xiaomi'}, {nome: 'Realme'}]);
        await db.categorias.bulkAdd([{nome: 'Tela'}, {nome: 'Bateria'}, {nome: 'Conector de Carga'}, {nome: 'Tampa'}, {nome: 'Câmera'}, {nome: 'Alto-falante'}, {nome: 'Placa'}]);
        await db.servicos.bulkAdd([
            {nome: 'Troca de Tela', precoBase: 0}, 
            {nome: 'Troca de Bateria', precoBase: 0}, 
            {nome: 'Conserto de Conector', precoBase: 0}, 
            {nome: 'Limpeza Interna', precoBase: 0}
        ]);
        console.log("Banco de dados inicial criado com sucesso!");
    }
}

// ==========================================
// 3. LÓGICA DE BACKUP E RESTAURAÇÃO
// ==========================================
async function exportarBackup() {
    const data = {};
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
        const data = JSON.parse(e.target.result);
        if(confirm("Isso apagará os dados atuais e restaurará o backup. Continuar?")) {
            for (let table of db.tables) {
                await table.clear();
                if (data[table.name]) await table.bulkAdd(data[table.name]);
            }
            alert("Backup restaurado com sucesso!");
            location.reload();
        }
    };
    reader.readAsText(file);
}

// ==========================================
// 4. GERADOR DE PDF (Com Assinatura, Garantia e Versículo)
// ==========================================
let itensOS = []; // Array temporário para os itens da OS atual

async function gerarPDF(tipo = 'orcamento') {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    // Cabeçalho SamTech
    doc.setFontSize(22);
    doc.setTextColor(0, 119, 182);
    doc.text("SAMTECH", 105, 20, null, null, "center");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("Manutenção em Celulares", 105, 26, null, null, "center");

    // Dados do Cliente e OS
    doc.text(`Data: ${new Date().toLocaleDateString()}`, 15, 40);
    doc.text(`Tipo: ${tipo.toUpperCase()}`, 150, 40);
    
    doc.text("Cliente: (Cliente Selecionado)", 15, 50);
    doc.text("Aparelho: (Modelo Selecionado)", 15, 56);

    // Tabela de Itens (Exemplo estático para testar o PDF)
    let y = 70;
    doc.text("Descrição", 15, y);
    doc.text("Valor", 150, y);
    doc.line(15, y+2, 195, y+2);
    y += 10;

    let total = 0;
    itensOS.forEach(item => {
        doc.text(item.descricao, 15, y);
        doc.text(`R$ ${item.valor.toFixed(2)}`, 150, y);
        total += item.valor;
        y += 8;
    });

    y += 10;
    doc.line(15, y, 195, y);
    y += 10;
    doc.setFontSize(14);
    doc.text(`TOTAL: R$ ${total.toFixed(2)}`, 150, y);

    // Assinatura
    if(tipo === 'nota') {
        y += 30;
        doc.setFontSize(10);
        doc.text("Assinatura do Cliente:", 15, y);
        
        const canvas = document.getElementById('assinatura-canvas');
        if(canvas && !isCanvasBlank(canvas)) {
            const imgData = canvas.toDataURL('image/png');
            doc.addImage(imgData, 'PNG', 15, y + 5, 80, 30);
        }
    }

    // Garantia e Versículo
    y += 50;
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text("Garantia: Oferecemos 3 meses por serviços sem cobrir danos a tela", 15, y);
    doc.text("e aparelhos abertos por terceiros.", 15, y + 5);

    y += 15;
    doc.setTextColor(0, 119, 182);
    doc.text("\"O meu Deus suprirá todas as vossas necessidades segundo as suas", 15, y);
    doc.text("riquezas em glória, em Cristo Jesus.\"", 15, y + 5);
    doc.setFontSize(8);
    doc.text("Filipenses 4:19", 15, y + 10);

    // Salvar o PDF
    doc.save(`SamTech_${tipo}_${Date.now()}.pdf`);
}

function isCanvasBlank(canvas) {
    const context = canvas.getContext('2d');
    const pixelBuffer = new Uint32Array(
        context.getImageData(0, 0, canvas.width, canvas.height).data.buffer
    );
    return !pixelBuffer.some(color => color !== 0);
}
