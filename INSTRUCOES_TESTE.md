# Instruções para Testar a Aplicação

## ✅ Correções Aplicadas

### 1. **Carregamento do Leaflet**
- ✅ Leaflet agora é carregado dinamicamente após o DOM estar pronto
- ✅ Verificação robusta se Leaflet está disponível
- ✅ Tratamento de erros de carregamento

### 2. **Inicialização do Mapa**
- ✅ Verificação se o elemento #map existe antes de inicializar
- ✅ Verificação se o elemento tem tamanho visível
- ✅ Logs detalhados para debugging
- ✅ Retry automático se o elemento não estiver pronto

### 3. **CSS do Mapa**
- ✅ Altura mínima garantida (600px)
- ✅ Estilos inline para garantir renderização
- ✅ Background color enquanto carrega
- ✅ Indicador de carregamento visual

### 4. **Tratamento de Erros**
- ✅ Try-catch em todas as funções críticas
- ✅ Validação de elementos DOM antes de usar
- ✅ Mensagens de erro claras
- ✅ Logs informativos no console

## 🧪 Como Testar

### Opção 1: Via Next.js (Recomendado)
1. Execute o servidor:
   ```bash
   npm run dev
   ```

2. Acesse no navegador:
   ```
   http://localhost:3000/map
   ```

3. Abra o Console do Desenvolvedor (F12) e verifique os logs:
   - Deve aparecer: "Script iniciado. Estado: ..."
   - Deve aparecer: "initializeApp() chamado"
   - Deve aparecer: "✅ Elemento #map encontrado"
   - Deve aparecer: "✅ Leaflet está disponível"
   - Deve aparecer: "✅✅✅ Mapa inicializado com sucesso! ✅✅✅"

### Opção 2: Arquivo HTML Direto
1. Abra o arquivo `TESTE_MAPA.html` diretamente no navegador
2. Se este funcionar, o problema pode estar no Next.js servindo o arquivo

### Opção 3: Verificar Erros
1. Abra o Console do Desenvolvedor (F12)
2. Vá na aba "Console"
3. Procure por erros em vermelho
4. Se houver erros, copie e me envie

## 🔍 Diagnóstico

### Se o mapa não aparecer:

1. **Verifique o Console:**
   - Abra F12 → Console
   - Procure por mensagens de erro
   - Veja quais logs aparecem

2. **Verifique a Rede:**
   - Abra F12 → Network
   - Recarregue a página
   - Verifique se `leaflet.js` está sendo carregado (status 200)
   - Verifique se os tiles do OpenStreetMap estão carregando

3. **Verifique o Elemento:**
   - Abra F12 → Elements
   - Procure por `<div id="map">`
   - Verifique se tem altura e largura definidas

## 🐛 Problemas Comuns

### Problema: "Leaflet não está disponível"
**Solução:** Verifique sua conexão com internet. O Leaflet é carregado do CDN.

### Problema: "Elemento #map não encontrado"
**Solução:** O HTML pode não estar sendo servido corretamente. Verifique se está acessando `/map` no Next.js.

### Problema: Mapa aparece em branco
**Solução:** 
- Verifique se os tiles estão carregando (Network tab)
- Verifique se há erros de CORS
- Tente recarregar a página

## 📝 Logs Esperados

Quando tudo estiver funcionando, você deve ver no console:
```
Script iniciado. Estado: complete
DOM já está carregado, inicializando imediatamente...
initializeApp() chamado
Estado do documento: complete
Leaflet disponível? false
Carregando Leaflet...
✅ Leaflet carregado com sucesso
Iniciando carregamento do mapa...
✅ Elemento #map encontrado
✅ Leaflet está disponível
Leaflet disponível, inicializando mapa...
initMap() chamado
✅ Elemento #map encontrado
✅ Leaflet está disponível
Tamanho do elemento mapa: [largura] x [altura]
Criando instância do mapa Leaflet...
✅ Mapa Leaflet criado
✅ Tiles adicionados
Configurando event listeners...
✅ Event listeners configurados
Carregando dados de crime...
✅✅✅ Mapa inicializado com sucesso! ✅✅✅
```

## 🚀 Próximos Passos

Se ainda não funcionar:
1. Me envie os logs do console
2. Me envie uma captura de tela
3. Me informe qual navegador está usando
4. Verifique se há bloqueadores de anúncio interferindo

