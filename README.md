### FRONT PDV

- O Front PDV é um sistema de Ponto de Venda (PDV) desktop voltado para pequenos e médios comércios, como mercados, padarias e lojas. O objetivo do projeto é oferecer uma solução comercial robusta para resolver dores reais do varejo, incluindo controle de estoque, fluxo de caixa, gestão de usuários e vendas por peso ou unidade.

### Funcionalidades Principais

- Validação de licença (Online via API/Neon e Offline via SQLite).

- Sistema de login com controle de acesso baseado em funções (Administrador e Operador).

- Abertura e fechamento de caixa.

- Tela de vendas com suporte a leitor de código de barras.

- Cadastro e gestão de produtos e estoque.

- Configuração de dados da loja e preferências do sistema.

- Atualizações automáticas integradas (Auto-update).

### Stack Tecnológica

# O projeto utiliza uma arquitetura híbrida, separando a interface desktop do servidor de validação.

- Desktop App (Frontend)

- Tauri (Rust)

- React

- TypeScript

- Vite

- Tailwind CSS

- Backend (API)

- Node.js

- Express

- TypeScript

- Bancos de Dados

- SQLite (Banco de dados local no desktop via @tauri-apps/plugin-sql)

- Neon PostgreSQL (Banco de dados na nuvem para validação de licenças)

### Arquitetura do Projeto

- O aplicativo desktop (Tauri) não acessa o banco de dados na nuvem (Neon) diretamente. Toda requisição que exige validação externa, como a checagem de licença, é enviada via requisição HTTP para a API Node.js. A API é a única responsável por se conectar ao Neon.

- Para operações offline e de rotina diária (como login de funcionários e vendas), o sistema utiliza o banco de dados local SQLite, garantindo que o PDV continue operando mesmo em caso de queda de internet.
