<div align="center">

<a href="https://igor1209.github.io/site-grupo-franca/"><img src=".github/readme/capa.jpg" alt="Topo do site do Grupo França: o título Crescimento exige direção sublinhado por uma caneta tinteiro 3D" width="100%"></a>

# Grupo França

**Site institucional com uma caneta 3D que escreve conforme a página rola.**

[![Site no ar](https://img.shields.io/badge/site-no_ar-0b0b0b?style=flat-square)](https://igor1209.github.io/site-grupo-franca/)
![Three.js](https://img.shields.io/badge/Three.js-0.170-0b0b0b?style=flat-square&logo=threedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-sem_framework-0b0b0b?style=flat-square&logo=javascript&logoColor=white)

### [Abrir o site →](https://igor1209.github.io/site-grupo-franca/)

</div>

<br>

![Rolagem do site: a caneta escreve, se fecha e se separa em três partes](.github/readme/rolagem.gif)

## A ideia

O Grupo França une consultoria, marketing e execução comercial em uma única operação. A caneta explica isso sem precisar de um gráfico: **a pena dá direção, a tinta aparece, o corpo dá firmeza**. Separada, cada parte resolve um pedaço. Juntas, escrevem.

Ela acompanha a página inteira. Sublinha o título, se desmonta para mostrar as três frentes, transforma um rabisco em plano e, no fim, assina a marca.

<table>
  <tr>
    <td width="50%"><img src=".github/readme/frentes.jpg" alt="Seção Consultoria, com a pena da caneta em destaque"><br><b>Consultoria</b>: a pena, que dá direção</td>
    <td width="50%"><img src=".github/readme/marketing.jpg" alt="Seção Marketing, com o cartucho de tinta em destaque"><br><b>Marketing</b>: a tinta, que aparece</td>
  </tr>
  <tr>
    <td><img src=".github/readme/metodo.jpg" alt="Seção Método, com um rabisco que vira uma linha organizada"><br><b>Método</b>: do rabisco ao plano</td>
    <td><img src=".github/readme/contato.jpg" alt="Seção Contato, com a opção Direção circulada pela caneta"><br><b>Contato</b>: a caneta circula a sua escolha</td>
  </tr>
</table>

## No celular

O layout e os movimentos têm uma versão própria para telas pequenas, com a caneta ajustada ao espaço livre de cada aparelho.

<div align="center">
  <img src=".github/readme/celular.png" alt="Quatro telas do site no celular: início, consultoria, método e contato" width="100%">
</div>

## Por dentro

- **Caneta feita em código:** a geometria é gerada com Three.js, sem arquivo de modelo 3D para baixar.
- **Tinta de verdade na página:** os traços são SVG, e a ponta da caneta segue cada linha enquanto ela é desenhada.
- **Interação:** a caneta se inclina com o mouse e pode ser girada com um arraste.
- **Desempenho:** se o aparelho não acompanha, o site reduz a resolução do 3D para manter o movimento fluido.
- **Sem 3D, o conteúdo continua:** se o WebGL ou as bibliotecas não carregarem, os textos e os links seguem visíveis.
- **Teclado:** atalho para pular ao conteúdo e foco visível nos links e botões.

## Tecnologias

| Parte | Uso |
| --- | --- |
| HTML, CSS e JavaScript | Página única, sem framework e sem etapa de build |
| [Three.js](https://threejs.org) 0.170 | Modelo, luz, sombras e materiais da caneta |
| [Lenis](https://github.com/darkroomengineering/lenis) 1.3 | Rolagem suave |
| [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk) | Tipografia |
| GitHub Pages | Hospedagem |

## Rodar no computador

Não há nada para instalar além do Python, usado só como servidor local. É preciso internet, porque as bibliotecas e a fonte vêm de CDN.

```bash
git clone https://github.com/igor1209/site-grupo-franca.git
cd site-grupo-franca
python3 -m http.server 8000
```

Depois, abra `http://localhost:8000`. No Windows, também dá para abrir direto com `ABRIR-SITE.bat`.

## Estrutura

```
index.html    conteúdo e seções
style.css     layout, cores e tipografia
site.js       caneta 3D, tinta e movimentos da página
assets/       logotipo
```

Cada envio para a branch `main` atualiza o site publicado.

---

<div align="center">

Desenvolvido por [Igor França](https://github.com/igor1209) · © 2026 Grupo França

</div>
