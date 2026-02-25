
const express = require('express');
const path = require('path');
const loki = require('lokijs');

const app = express();

// LIMITE AUMENTADO PARA 20MB PARA SUPORTAR VÁRIAS FOTOS EM ALTA RESOLUÇÃO
app.use(express.json({ limit: '20mb' })); 
app.use(express.urlencoded({ limit: '20mb', extended: true }));

const db = new loki('yuri_celulares.db', { 
    autosave: true, 
    autosaveInterval: 1000, 
    autoload: true, 
    autoloadCallback: () => {
        ordens = db.getCollection('ordens') || db.addCollection('ordens');
    }
});
let ordens;

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/painel', (req, res) => res.sendFile(path.join(__dirname, 'consulta.html')));
app.get('/cliente', (req, res) => res.sendFile(path.join(__dirname, 'cliente.html')));

app.post('/salvar', (req, res) => {
    const cpfLimpo = req.body.cpf.replace(/\D/g, "");
    const novaEntrada = { 
        ...req.body, 
        cpf: cpfLimpo, 
        excluido: false, 
        data_ms: Date.now(), 
        data_registro: new Date().toLocaleString('pt-BR'), 
        status: 'A caminho da loja',
        fotos: [] 
    };
    ordens.insert(novaEntrada);
    res.json({ mensagem: "OK", cpf: cpfLimpo });
});

app.get('/todas-os', (req, res) => res.json(ordens.find({ excluido: false })));
app.get('/lixeira-os', (req, res) => res.json(ordens.find({ excluido: true })));
app.get('/historico/:cpf', (req, res) => res.json(ordens.find({ cpf: req.params.cpf.replace(/\D/g, "") })));

app.post('/atualizar-os', (req, res) => {
    const os = ordens.findOne({ cpf: req.body.cpf, data_ms: req.body.data_ms });
    if (os) {
        if (req.body.deletarReal === true) {
            ordens.remove(os);
        } else {
            // LÓGICA DE FOTOS: Adiciona na lista sem apagar as que já existem
            if (req.body.novaFoto) {
                if (!os.fotos) os.fotos = [];
                // Limite de segurança: 10 fotos por aparelho para não travar o banco
                if (os.fotos.length < 10) {
                    os.fotos.push(req.body.novaFoto);
                }
                delete req.body.novaFoto; 
            }
            
            // PRESERVAÇÃO DE DADOS: Garante que o checklist técnico e o endereço não sumam
            // ao atualizar o status para "Pronto" ou "Em andamento"
            Object.assign(os, req.body);
            ordens.update(os);
        }
        db.saveDatabase();
        res.json({ mensagem: "OK" });
    } else { res.status(404).send(); }
});

app.listen(3000, () => console.log("🚀 Yuri Celulares - SISTEMA COMPLETO ATIVADO"));
