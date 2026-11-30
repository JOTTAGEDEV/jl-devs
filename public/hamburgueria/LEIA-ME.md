# Brasa Burger Club

Template estático para uma hamburgueria fictícia em Pinheiros, São Paulo. Na abertura, um cozinheiro fecha e finaliza um hambúrguer em uma tomada contínua. Role para acompanhar o gesto, volte para rever um detalhe ou use os botões de etapa.

## Abrir o site

Abra `index.html` no navegador. Clique em **Ver a montagem** para assistir ao vídeo do início ao fim ou role a página para controlar a montagem. Os dois modos funcionam mesmo sem conexão. Para conferir o comportamento em hospedagem, sirva a pasta por HTTP.

```powershell
python -m http.server 8000
```

Edite o objeto `CONFIG`, no início de `index.html`, para trocar cardápio, horários, canais, dúvidas e fotos ou ocultar seções. Preços são números em reais. O horário em destaque é calculado no fuso de São Paulo, com os dados fictícios configurados. A demonstração exibe uma prévia do WhatsApp e um link de exemplo para o iFood. A edição para uma empresa real deve revisar `noindex`, endereços, contatos e links.

## Origem da mídia

A abertura usa a filmagem [Person Making Hamburger, de Los Muertos Crew](https://www.pexels.com/video/person-making-hamburger-8477404/), disponibilizada sob a [licença Pexels](https://www.pexels.com/license/). Os dois vídeos contêm os mesmos 223 quadros da tomada original, com cerca de 9,3 segundos. A edição ajusta o enquadramento para desktop e acompanha as mãos no corte vertical. A vitrine do Brasa de Cebola usa a fotografia de referência fornecida na conversa.

O campo `midiaFlow.abertura` informa a fração do vídeo que toca automaticamente e sua duração em segundos. Remova esse campo se a próxima mídia já começar na posição desmontada.

Para usar outros vídeos, inclusive exportações do Google Flow, substitua os vídeos em `assets/cena/` e atualize `CONFIG.midiaFlow.arquivos`. Os caminhos são relativos a `assets`, por exemplo `"cena/cena.mp4"`. Os quadros iniciais visíveis antes da decodificação usam `assets/hero.*` e `assets/hero-mobile.*`. Com mídia carregada, a rolagem controla o canvas. Movimento reduzido e economia de dados mostram o hambúrguer montado como imagem estática. A lista vazia mantém a imagem visível e dispensa as dependências do player.

### Formatos aceitos para substituição dos vídeos

| Tamanho | H.264 | HEVC | AV1 |
| --- | --- | --- | --- |
| 1920 × 1080 | `cena.mp4` | `cena.hevc.mp4` | `cena.av1.mp4` |
| 1080 × 1920 | `cena-retrato.mp4` | `cena-retrato.hevc.mp4` | `cena-retrato.av1.mp4` |
| 720 × 1280 | `cena-retrato-leve.mp4` | `cena-retrato-leve.hevc.mp4` | `cena-retrato-leve.av1.mp4` |

As variantes modernas são opcionais. Para uma busca suave, use MP4 com quadros-chave frequentes, preferencialmente a cada oito quadros. O navegador prefere AV1 com decodificação eficiente, depois HEVC se suportado e fluido, depois H.264.

### Quadros

| Tamanho | Primeiro quadro | Último quadro |
| --- | --- | --- |
| 1920 × 1080 | `cena-poster.avif`, `cena-poster.webp`, `cena-poster.jpg` | `cena-final.avif`, `cena-final.webp`, `cena-final.jpg` |
| 1080 × 1920 | `cena-poster-retrato.avif`, `cena-poster-retrato.webp`, `cena-poster-retrato.jpg` | `cena-final-retrato.avif`, `cena-final-retrato.webp`, `cena-final-retrato.jpg` |

### Prompt para os dois vídeos

> Shoot an eight-second editorial food film that ends on the supplied reference photograph of a finished burger. Feature one tall 180 g beef patty with a grilled crust, soft golden onions, a slice of tomato, pickles and a toasted sesame bun. Open with the ingredients, then show the patty searing on the grill and the onions turning golden. Bring the ingredients together and hold on the finished burger. Preserve its proportions, ingredient order and appearance from the reference. Use natural highlights, a soft warm key light and a quiet background. Keep the food details sharp and the scene free of lettering or graphics.

Gere separadamente em **16:9** e **9:16**. Em 16:9, alinhe o burger a 72% da largura e deixe a metade esquerda escura para o texto. Em 9:16, centralize o burger na metade superior e reserve o terço inferior para o texto do site. No quadro final, mantenha o burger inteiro dentro dos dois formatos.

### Fotos definitivas da galeria

As três fotos abaixo substituem reservas ilustrativas já incluídas. Salve cada uma em AVIF, WebP e JPG na pasta `assets/fotos/` e informe o caminho `.webp` em `foto` no item correspondente de `CONFIG.galeria`.

| Arquivos | Tamanho | Prompt de foto para o Flow |
| --- | --- | --- |
| `salao-balcao.avif`, `salao-balcao.webp`, `salao-balcao.jpg` | 1200 × 900 | Photorealistic editorial photograph of the pickup counter in a small Pinheiros burger club. Unprinted butcher paper on a low stainless-steel tray, dark fluted walnut, off-white vintage square tiles, muted tungsten light. No lettering, no logo, no people. |
| `salao-fachada.avif`, `salao-fachada.webp`, `salao-fachada.jpg` | 900 × 1200 | Editorial photo of a compact iron-framed São Paulo burger bar facade at blue hour. Warm light through the window, discreet amber neon without readable letters, dark wood and a quiet residential sidewalk. No people, no lettering, no logos. |
| `salao-mesa.avif`, `salao-mesa.webp`, `salao-mesa.jpg` | 900 × 1200 | Close editorial food photo of hand-cut fries on butcher paper in a steel tray and a tall passionfruit soda on a dark walnut table. Off-white tiled bar softly blurred behind, warm low-angle light, natural appetizing color, no hands, no lettering, no logos. |

As demais fotos ilustrativas foram criadas com ImageGen. A licença da fonte Archivo e os arquivos locais do GSAP ficam em `assets`.
