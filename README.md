# Entre Dias 2.0

[**Abrir o app**](https://entre-dias-app.vercel.app/)

Agenda pessoal instalável com interpretação de convites, voz, imagens e documentos no próprio aparelho. O Entre Dias Intelligence sugere compromissos, que você pode revisar antes de salvar.

## Estrutura

- `src/` contém a interface, o motor Intelligence e os workers.
- `assets/` reúne a arte, os ícones e os arquivos de OCR.
- `api/` contém as funções Vercel de login, calendário e notificações.
- `db/` contém o SQL do Supabase.
- `scripts/` e `tests/` contêm o build e os testes.

Rode `npm test` para verificar as regras de interpretação.

O build gera `dist/` com o modelo de voz e os leitores de mídia. O processamento de áudio, imagens e documentos ocorre no navegador.

## Publicar a atualização

1. Faça um backup JSON pela opção **Exportar meus dados** no app em uso.
2. Em uma instalação nova, aplique `db/schema.sql` pelo SQL Editor do Supabase. Uma instância existente e configurada dispensa essa etapa.
3. Publique este projeto no mesmo domínio HTTPS da Vercel para reaproveitar a instalação e as permissões. O comando configurado é `npm ci --ignore-scripts`, seguido de `npm run build`. As funções de `api/` devem ser publicadas junto com `dist/`.
4. Preserve as variáveis `APP_USERNAME`, `APP_PASSWORD` (mínimo de 16 caracteres), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT`. Use um e-mail com prefixo `mailto:` ou um endereço HTTPS para o assunto VAPID. `src/config.js` leva apenas os valores públicos e a chave VAPID pública correspondente à do servidor.
5. Confirme que o Cron da Vercel chama `/api/reminders` com `CRON_SECRET`. O agendamento fornecido roda às 11h UTC, 8h em São Paulo. Por padrão, ele envia lembretes 7, 5, 3 e 1 dia antes e no dia. Em Opções → Notificações, é possível escolher quais dias usar e adicionar uma antecedência personalizada. Vercel e o provedor de push controlam a execução e a entrega. A rota permite chamadas autenticadas adicionais no mesmo dia, sem reenviar a um aparelho cujo envio foi registrado. Isso permite configurar uma segunda execução em um agendador compatível quando necessário.

A publicação pode reaproveitar os modelos que já estão no pacote. Para reconstruir em outro ambiente, rode `npm ci --ignore-scripts` e `npm run build`. Sem os modelos locais, o build obtém do Hugging Face a revisão definida em `scripts/prepare-model.mjs`. Para desenvolver com o login e as funções, use `vercel dev` com as variáveis do projeto em um ambiente autorizado.

## Preparar o iPhone

1. No Safari em iOS 16.4 ou mais recente, abra o domínio publicado. Toque em **Compartilhar → Adicionar à Tela de Início** e abra o app pelo ícone.
2. Faça login com internet uma vez. O app salva o pacote de mídia automaticamente após o acesso. Deixe o app aberto até **Opções → Voz e imagens** mostrar **Voz e leitor de imagens salvos neste aparelho**. Faça isso em cada dispositivo ou navegador. Se o sistema limpar o armazenamento, abra o app com internet e toque em **Preparar neste aparelho**.
3. Em **Opções**, toque em **Ativar notificações**, aceite a permissão e use **Enviar teste**. Confira no iPhone a chegada do teste. A entrega depende da rede, dos ajustes do aparelho e do agendador.
4. Para mostrar compromissos, gere um link privado em **Opções → Calendário do iPhone**, toque em **Assinar no iPhone** e adicione o widget **Calendário**. Também dá para colar o link em **Calendário → Adicionar calendário → Adicionar assinatura**. O Calendário atualiza a assinatura no ritmo do iOS. O link concede acesso aos detalhes dos compromissos agendados. Guarde-o em particular. Gerar outro link ou tocar em **Revogar link** invalida o anterior.
5. Para um widget que abra a agenda, copie **Copiar link da agenda**, crie um atalho com **Abrir URLs** e selecione o atalho no widget **Atalhos**. Os outros links abrem voz, foto ou texto.

## Arquivos compatíveis

- Áudio de até 20 MB e 3 minutos. M4A/AAC, MP3 e WAV são preferíveis para uso entre plataformas. O app também abre FLAC, WebM e Ogg/Opus quando o navegador ou o leitor integrado consegue decodificar o arquivo. Arquivos Ogg têm leitor alternativo local. Revise o texto reconhecido antes de salvar.
- Imagens de até 20 MB para OCR. JPEG, PNG, WebP, GIF, BMP e HEIC/HEIF. A leitura usa o primeiro quadro de imagens animadas.
- Documentos em PDF (inclusive digitalizados, até 30 páginas), Word `.docx`, Excel `.xlsx` ou `.xls`, planilhas `.ods`, CSV/TSV, texto `.txt`, e-mails `.eml` e convites `.ics`. Em **Lançar → Arquivo**, selecione o arquivo de até 20 MB. Também pode colar o texto ou enviar uma captura de e-mail ou convite.
- Os arquivos são lidos localmente. A agenda recebe as sugestões selecionadas após **Salvar**. Confira títulos, datas, horários e notas extraídos, especialmente em documentos escaneados e convites recorrentes.
- Backups em JSON no formato do Entre Dias. A importação substitui os dados atuais após confirmação.
- Exportação de compromissos e lembretes em iCalendar (`.ics`). Para atualizações automáticas, use a assinatura privada do Calendário.

O app salva compromissos e anotações no dispositivo durante uso offline, com sincronização ao reconectar. Áudios e imagens importados ficam na sessão atual enquanto são processados. As sugestões aprovadas podem ser salvas como compromissos.
