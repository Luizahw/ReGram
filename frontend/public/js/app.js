const API = '/api';
const state = { token: localStorage.getItem('regram_token'), me: null, view: 'home', profileId: null, conversationId: null, posts: [], stories: [], users: [] };
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const asArray = value => Array.isArray(value) ? value : [];
let profilePhotoPreviewUrl = null;
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const image = (url, name = '', userId = null) => {
  const currentAvatar = state.me && Number(userId) === Number(state.me.id_usuario) ? ' current-avatar' : '';
  return url
    ? `<img class="avatar-img${currentAvatar}" src="${escapeHtml(url)}" alt="">`
    : `<span class="avatar-fallback${currentAvatar}">${escapeHtml((name || '?').slice(0, 1).toUpperCase())}</span>`;
};
const dateLabel = value => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const toast = message => { const el = $('#toast'); el.textContent = message; el.classList.add('visible'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('visible'), 2800); };

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (state.token) headers.set('Authorization', `Bearer ${state.token}`);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && state.token) signOut(false);
    throw new Error(data?.mensagem || 'Não foi possível concluir a solicitação.');
  }
  return data;
}
function signOut(showMessage = true) {
  localStorage.removeItem('regram_token'); state.token = null; state.me = null;
  $('#app-view').classList.add('is-hidden'); $('#auth-view').classList.remove('is-hidden');
  if (showMessage) toast('Você saiu da sua conta.');
}
function initials(user = state.me) { return (user?.nome || user?.username || 'R').slice(0, 1).toUpperCase(); }
function setAvatar(el, user) { if (el) el.innerHTML = image(user?.foto_perfil, user?.username || user?.nome, user?.id_usuario); }
function refreshCurrentAvatars() {
  $$('.current-avatar').forEach(avatar => {
    const template = document.createElement('template');
    template.innerHTML = image(state.me?.foto_perfil, state.me?.username || state.me?.nome, state.me?.id_usuario);
    avatar.replaceWith(template.content.firstElementChild);
  });
  setAvatar($('#nav-avatar'), state.me);
  setAvatar($('#mobile-avatar'), state.me);
}
async function enterApp(token) {
  state.token = token; localStorage.setItem('regram_token', token);
  try {
    state.me = await api('/usuarios/me');
    $('#auth-view').classList.add('is-hidden'); $('#app-view').classList.remove('is-hidden');
    setAvatar($('#nav-avatar'), state.me); setAvatar($('#mobile-avatar'), state.me);
    await navigate('home');
    const sharedPost = location.hash.match(/^#publicacao-(\d+)$/);
    if (sharedPost) await openPost(sharedPost[1]);
  } catch (error) { signOut(false); toast(error.message); }
}

$('#login-form').addEventListener('submit', async event => {
  event.preventDefault(); const message = $('#login-message'); message.textContent = '';
  const form = new FormData(event.currentTarget);
  try { const result = await api('/usuarios/login', { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) }); await enterApp(result.token); }
  catch (error) { message.textContent = error.message; }
});
$('#signup-form').addEventListener('submit', async event => {
  event.preventDefault(); const form = new FormData(event.currentTarget); const message = $('#signup-message'); message.textContent = '';
  try { await api('/usuarios/cadastro', { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) }); $('#signup-dialog').close(); event.currentTarget.reset(); $('#login-message').textContent = 'Conta criada. Entre com seu e-mail e senha.'; }
  catch (error) { message.textContent = error.message; }
});

async function navigate(view) {
  state.view = view;
  $$('.main-nav [data-view], .mobile-nav [data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === view));
  const main = $('#main-content'); const rail = $('#right-rail'); rail.innerHTML = '';
  main.innerHTML = '<p class="loading">Carregando…</p>';
  try {
    if (view === 'home') await renderHome(main, rail);
    else if (view === 'explore') await renderExplore(main);
    else if (view === 'search') renderSearch(main);
    else if (view === 'profile') await renderProfile(main, state.profileId || state.me.id_usuario);
    else if (view === 'notifications') await renderNotifications(main);
    else if (view === 'messages') await renderMessages(main);
    else if (view === 'saved') await renderSaved(main);
  } catch (error) { main.innerHTML = `<p class="error-state">${escapeHtml(error.message)}</p>`; }
}

async function renderHome(main, rail) {
  const [postsResponse, storiesResponse, usersResponse] = await Promise.all([api('/posts'), api('/stories'), api('/usuarios?busca=')]);
  const posts = asArray(postsResponse);
  const stories = asArray(storiesResponse);
  const users = asArray(usersResponse);
  state.posts = posts; state.stories = stories;
  main.className = 'main-content feed-column';
  main.innerHTML = `<section class="stories-row">${stories.map(story => `<button class="story-button" data-story="${story.id_story}">${image(story.foto_perfil, story.username, story.id_usuario)}<span class="story-name">${escapeHtml(story.username)}</span>${story.visto ? '' : '<i class="story-unseen"></i>'}</button>`).join('')}<button class="story-button own-story" data-action="create-story"><span class="story-add">＋</span><span class="story-name">Seu story</span></button></section><div class="feed-list">${posts.length ? posts.map(renderPost).join('') : '<section class="empty-state"><h2>Seu feed começa aqui</h2><p>Pesquise pessoas e siga contas para acompanhar as publicações delas.</p><button class="secondary-button" data-view="search">Encontrar pessoas</button></section>'}</div>`;
  const candidates = users.filter(user => Number(user.id_usuario) !== Number(state.me.id_usuario)).slice(0, 20);
  const followStates = await Promise.all(candidates.map(user => api(`/social/usuarios/${user.id_usuario}/estado`)));
  const suggestions = candidates.filter((_user, index) => !followStates[index]?.seguindo).slice(0, 5);
  rail.innerHTML = `<div class="current-user">${image(state.me.foto_perfil,state.me.username,state.me.id_usuario)}<div><strong>${escapeHtml(state.me.username)}</strong><small>${escapeHtml(state.me.nome)}</small></div><button class="link-button" data-view="profile">Perfil</button></div><div class="suggestions-head"><strong>Sugestões para você</strong><button class="link-button" data-view="search">Ver todas</button></div>${suggestions.length ? suggestions.map(user => `<div class="suggestion">${image(user.foto_perfil,user.username,user.id_usuario)}<div><strong>${escapeHtml(user.username)}</strong><small>Da comunidade ReGram</small></div><button class="link-button" data-follow="${user.id_usuario}">Seguir</button></div>`).join('') : '<p class="suggestions-empty">Não há sugestões novas agora.</p>'}<button class="rail-link" data-view="saved">Publicações salvas</button>`;
}

function renderPost(post) {
  const owned = Number(post.id_usuario) === Number(state.me.id_usuario);
  return `<article class="post-card" data-post="${post.id_post}"><header class="post-top"><button class="user-link" data-profile="${post.id_usuario}">${image(post.foto_perfil,post.username,post.id_usuario)}<strong>${escapeHtml(post.username)}</strong></button><time>${dateLabel(post.data_publicacao)}</time>${owned ? `<button class="icon-button" data-edit-post="${post.id_post}" aria-label="Editar legenda">···</button><button class="subtle-button danger-text" data-delete-post="${post.id_post}">Excluir</button>` : ''}</header><img class="post-media" src="${escapeHtml(post.imagem)}" alt="Publicação de ${escapeHtml(post.username)}" loading="lazy"><div class="post-body"><div class="post-actions"><button class="icon-button ${Number(post.curtido) ? 'liked' : ''}" data-like="${post.id_post}" aria-label="Curtir">${Number(post.curtido) ? '♥' : '♡'}</button><button class="icon-button" data-comments="${post.id_post}" aria-label="Comentários">◯</button><button class="icon-button" data-share="${post.id_post}" aria-label="Copiar link">↗</button><button class="icon-button save-button ${Number(post.salvo) ? 'saved' : ''}" data-save="${post.id_post}" aria-label="Salvar">${Number(post.salvo) ? '▣' : '⌑'}</button></div><strong class="like-count" data-like-count="${post.id_post}">${Number(post.quantidade_curtidas)} curtidas</strong>${post.legenda ? `<p class="post-caption"><strong>${escapeHtml(post.username)}</strong> ${escapeHtml(post.legenda)}</p>` : ''}<button class="subtle-button" data-comments="${post.id_post}">Ver comentários (${Number(post.quantidade_comentarios)})</button><div class="comment-area" data-comment-area="${post.id_post}"></div><form class="comment-form" data-comment-form="${post.id_post}"><input name="comentario" maxlength="1000" placeholder="Adicione um comentário…" required><button class="link-button" type="submit">Publicar</button></form></div></article>`;
}

async function renderExplore(main) {
  const posts = asArray(await api('/posts?explorar=true')); state.posts = posts; main.className = 'main-content explore-page';
  main.innerHTML = `<header class="page-heading"><h1>Explorar</h1><p>Publicações da comunidade ReGram</p></header><div class="explore-grid">${posts.map(post => `<button class="explore-tile" data-open-post="${post.id_post}" title="Publicação de @${escapeHtml(post.username)}"><img src="${escapeHtml(post.imagem)}" alt="Publicação de ${escapeHtml(post.username)}" loading="lazy"><span>♡ ${Number(post.quantidade_curtidas)}　◯ ${Number(post.quantidade_comentarios)}</span></button>`).join('')}</div>${posts.length ? '' : '<p class="empty-state">Ainda não há publicações para explorar.</p>'}`;
}
function renderSearch(main) {
  main.className = 'main-content search-page'; main.innerHTML = '<header class="page-heading"><h1>Pesquisa</h1></header><form id="search-form" class="search-form"><input name="busca" placeholder="Pesquise pessoas por nome ou usuário" maxlength="100"><button class="primary-button">Pesquisar</button></form><div id="search-results"></div>';
  $('#search-form').addEventListener('submit', async event => { event.preventDefault(); const term = new FormData(event.currentTarget).get('busca'); const users = asArray(await api(`/usuarios?busca=${encodeURIComponent(term)}`)); $('#search-results').innerHTML = users.map(user => `<article class="user-result">${image(user.foto_perfil,user.username,user.id_usuario)}<button class="user-result-name" data-profile="${user.id_usuario}"><strong>${escapeHtml(user.username)}</strong><span>${escapeHtml(user.nome)}</span></button>${Number(user.id_usuario) !== Number(state.me.id_usuario) ? `<button class="secondary-button" data-follow="${user.id_usuario}">Seguir</button><button class="subtle-button" data-message-user="${user.id_usuario}">Mensagem</button>` : ''}</article>`).join('') || '<p class="empty-state">Nenhuma pessoa encontrada.</p>'; });
}
async function renderProfile(main, id) {
  const [user, postsResponse] = await Promise.all([api(`/usuarios/${id}`), api(`/posts/usuario/${id}`)]);
  const posts = asArray(postsResponse);
  state.profileId = Number(id); state.posts = posts;
  const own = Number(id) === Number(state.me.id_usuario);
  const [followersResponse, followingResponse] = await Promise.all([api(`/social/usuarios/${id}/seguidores`), api(`/social/usuarios/${id}/seguindo`)]);
  const followers = asArray(followersResponse);
  const following = asArray(followingResponse);
  main.className = 'main-content profile-page';
  const relation = own ? { seguindo: false } : await api(`/social/usuarios/${id}/estado`);
  const profileAvatar = own
    ? `<button class="profile-photo-trigger" type="button" data-action="change-profile-photo" aria-label="Alterar foto de perfil">${image(user.foto_perfil, user.username, user.id_usuario)}<span class="photo-edit-indicator">Alterar foto</span></button>`
    : image(user.foto_perfil, user.username, user.id_usuario);
  main.innerHTML = `<header class="profile-header">${profileAvatar}<div class="profile-info"><div class="profile-title"><h1>${escapeHtml(user.username)}</h1>${own ? '<button class="primary-button" data-action="edit-profile">Editar perfil</button><button class="secondary-button" data-view="saved">Salvos</button><button class="subtle-button" data-action="logout">Sair</button>' : `<button class="primary-button" data-follow="${id}">${relation.seguindo ? 'Deixar de seguir' : 'Seguir'}</button><button class="secondary-button" data-message-user="${id}">Mensagem</button>`}</div><div class="profile-stats"><span><strong>${posts.length}</strong> publicações</span><button data-relations="seguidores:${id}"><strong>${followers.length}</strong> seguidores</button><button data-relations="seguindo:${id}"><strong>${following.length}</strong> seguindo</button></div><strong>${escapeHtml(user.nome)}</strong><p>${escapeHtml(user.bio || '')}</p></div></header><div class="profile-grid">${posts.map(post => `<button class="explore-tile" data-open-post="${post.id_post}"><img src="${escapeHtml(post.imagem)}" alt="Publicação" loading="lazy"><span>♡ ${Number(post.quantidade_curtidas)}　◯ ${Number(post.quantidade_comentarios)}</span></button>`).join('')}</div>${posts.length ? '' : '<p class="empty-state">Nenhuma publicação ainda.</p>'}`;
}
async function renderSaved(main) {
  const posts = asArray(await api('/posts/salvos')); state.posts = posts; main.className = 'main-content feed-column';
  main.innerHTML = '<header class="page-heading"><h1>Publicações salvas</h1></header>' + (posts.length ? `<div class="feed-list">${posts.map(renderPost).join('')}</div>` : '<p class="empty-state">As publicações que você salvar aparecerão aqui.</p>');
}
async function renderNotifications(main) {
  const notifications = asArray(await api('/social/notificacoes'));
  main.className = 'main-content notifications-page'; main.innerHTML = `<header class="page-heading"><h1>Notificações</h1><button class="link-button" data-read-all>Marcar todas como lidas</button></header><div class="notification-list">${notifications.map(n => `<article class="notification ${Number(n.lida) ? '' : 'unread'}">${image(n.foto_perfil,n.username,n.id_ator)}<p><button class="user-result-name" data-profile="${n.id_ator}"><strong>${escapeHtml(n.username)}</strong></button> ${n.tipo === 'curtida' ? 'curtiu sua publicação.' : n.tipo === 'comentario' ? 'comentou na sua publicação.' : 'começou a seguir você.'}<time>${dateLabel(n.data_criacao)}</time></p>${n.id_post ? `<button class="secondary-button" data-open-post="${n.id_post}">Ver publicação</button>` : ''}<button class="subtle-button" data-read="${n.id_notificacao}">${Number(n.lida) ? 'Lida' : 'Marcar como lida'}</button></article>`).join('') || '<p class="empty-state">Suas notificações aparecerão aqui.</p>'}</div>`;
}
async function renderMessages(main) {
  const conversations = asArray(await api('/mensagens')); main.className = 'main-content messages-page';
  const selected = state.conversationId;
  main.innerHTML = `<section class="inbox"><header class="page-heading"><h1>Mensagens</h1></header>${conversations.map(c => `<button class="conversation-row ${Number(c.id_conversa) === Number(selected) ? 'active' : ''}" data-conversation="${c.id_conversa}">${image(c.foto_perfil,c.username,c.id_usuario)}<span><strong>${escapeHtml(c.username)}</strong><small>${escapeHtml(c.ultima_mensagem || 'Inicie uma conversa')}</small></span>${Number(c.nao_lidas) ? `<i>${Number(c.nao_lidas)}</i>` : ''}</button>`).join('') || '<p class="empty-state">Encontre uma pessoa na Pesquisa para iniciar uma conversa.</p>'}</section><section class="chat-panel" id="chat-panel">${selected ? '<p class="loading">Carregando conversa…</p>' : '<p class="empty-state">Selecione uma conversa para ver as mensagens.</p>'}</section>`;
  if (selected) await renderChat(selected);
}
async function renderChat(id) {
  const messages = asArray(await api(`/mensagens/${id}`)); const panel = $('#chat-panel'); if (!panel) return;
  panel.innerHTML = `<div class="chat-messages">${messages.map(m => `<p class="chat-bubble ${Number(m.id_remetente) === Number(state.me.id_usuario) ? 'mine' : ''}">${escapeHtml(m.texto)}<time>${dateLabel(m.data_envio)}</time></p>`).join('')}</div><form class="chat-form" data-chat-form="${id}"><input name="texto" maxlength="4000" placeholder="Escreva uma mensagem…" required><button class="primary-button">Enviar</button></form>`;
  panel.querySelector('.chat-messages').scrollTop = panel.querySelector('.chat-messages').scrollHeight;
}

async function toggleFollow(id, button) {
  const result = await api(`/social/usuarios/${id}/seguir`, { method: 'POST' });
  if (button) button.textContent = result.seguindo ? 'Deixar de seguir' : 'Seguir';
  toast(result.seguindo ? 'Você começou a seguir esse perfil.' : 'Você deixou de seguir esse perfil.');
}
async function showComments(postId, container) {
  if (!container) return;
  const comments = asArray(await api(`/social/posts/${postId}/comentarios`));
  container.innerHTML = comments.map(comment => `<div class="comment-row"><p><strong>${escapeHtml(comment.username)}</strong> ${escapeHtml(comment.comentario)}</p>${Number(comment.id_usuario) === Number(state.me.id_usuario) ? `<span><button class="subtle-button" data-edit-comment="${comment.id_comentario}">Editar</button><button class="subtle-button danger-text" data-delete-comment="${comment.id_comentario}">Excluir</button></span>` : ''}</div>`).join('') || '<p class="subtle-text">Nenhum comentário ainda.</p>';
}

document.addEventListener('click', async event => {
  const button = event.target.closest('button, a'); if (!button) return;
  try {
    if (button.dataset.view) { event.preventDefault(); state.profileId = null; await navigate(button.dataset.view); }
    else if (button.dataset.action === 'show-signup') $('#signup-dialog').showModal();
    else if (button.dataset.action === 'close-dialog') button.closest('dialog').close();
    else if (button.dataset.action === 'choose-profile-photo') $('#profile-photo-input').click();
    else if (button.dataset.action === 'cancel-profile-photo') $('#profile-photo-dialog').close();
    else if (button.dataset.action === 'change-profile-photo' || button.dataset.action === 'edit-profile') showProfilePhotoDialog();
    else if (button.dataset.action === 'edit-profile-details') { $('#profile-photo-dialog').close(); await editProfile(); }
    else if (button.dataset.action === 'logout') signOut();
    else if (button.dataset.action === 'forgot') toast('Entre em contato com o suporte para recuperar seu acesso.');
    else if (button.dataset.action === 'create-post') { $('#compose-form').reset(); $('#compose-dialog').showModal(); }
    else if (button.dataset.action === 'create-story') $('#story-dialog').showModal();
    else if (button.dataset.follow) await toggleFollow(button.dataset.follow, button);
    else if (button.dataset.profile) { state.profileId = Number(button.dataset.profile); await navigate('profile'); }
    else if (button.dataset.like) { const result = await api(`/social/posts/${button.dataset.like}/curtida`, { method: 'POST' }); button.classList.toggle('liked', result.curtido); button.textContent = result.curtido ? '♥' : '♡'; $(`[data-like-count="${button.dataset.like}"]`).textContent = `${result.quantidade_curtidas} curtidas`; }
    else if (button.dataset.save) { const result = await api(`/posts/${button.dataset.save}/salvar`, { method: 'POST' }); button.classList.toggle('saved', result.salvo); button.textContent = result.salvo ? '▣' : '⌑'; }
    else if (button.dataset.comments) await showComments(button.dataset.comments, $(`[data-comment-area="${button.dataset.comments}"]`));
    else if (button.dataset.deleteComment) { if (!confirm('Excluir este comentário?')) return; await api(`/social/comentarios/${button.dataset.deleteComment}`, { method: 'DELETE' }); const postId = button.closest('.post-card').dataset.post; await showComments(postId, $(`[data-comment-area="${postId}"]`)); const countButton = button.closest('.post-card').querySelector(`.subtle-button[data-comments="${postId}"]`); const count = Number(countButton.textContent.match(/\d+/)?.[0] || 0); countButton.textContent = `Ver comentários (${Math.max(0,count-1)})`; }
    else if (button.dataset.editComment) { const comment = button.closest('.comment-row').querySelector('p').textContent.replace(/^\S+\s*/, ''); const value = prompt('Editar comentário:', comment); if (value === null) return; await api(`/social/comentarios/${button.dataset.editComment}`, { method: 'PUT', body: JSON.stringify({ comentario: value }) }); const postId = button.closest('.post-card').dataset.post; await showComments(postId, $(`[data-comment-area="${postId}"]`)); }
    else if (button.dataset.editPost) { const post = state.posts.find(item => Number(item.id_post) === Number(button.dataset.editPost)); const caption = prompt('Editar legenda:', post?.legenda || ''); if (caption === null) return; await api(`/posts/${button.dataset.editPost}`, { method: 'PUT', body: JSON.stringify({ legenda: caption }) }); toast('Legenda atualizada.'); await navigate(state.view); }
    else if (button.dataset.deletePost) { if (!confirm('Excluir esta publicação?')) return; await api(`/posts/${button.dataset.deletePost}`, { method: 'DELETE' }); toast('Publicação removida.'); await navigate(state.view); }
    else if (button.dataset.share) { await navigator.clipboard.writeText(`${location.origin}/#publicacao-${button.dataset.share}`); toast('Link copiado.'); }
    else if (button.dataset.messageUser) { const conversation = await api('/mensagens', { method: 'POST', body: JSON.stringify({ id_usuario: Number(button.dataset.messageUser) }) }); state.conversationId = conversation.id_conversa; await navigate('messages'); }
    else if (button.dataset.conversation) { state.conversationId = Number(button.dataset.conversation); await renderMessages($('#main-content')); }
    else if (button.dataset.read) { await api(`/social/notificacoes/${button.dataset.read}/lida`, { method: 'PATCH' }); button.closest('.notification').classList.remove('unread'); button.textContent = 'Lida'; }
    else if (button.hasAttribute('data-read-all')) { await api('/social/notificacoes/todas/lida', { method: 'PATCH' }); await navigate('notifications'); }
    else if (button.dataset.story) await openStory(button.dataset.story);
    else if (button.dataset.relations) await showRelations(button.dataset.relations);
    else if (button.dataset.openPost) await openPost(button.dataset.openPost);
  } catch (error) { toast(error.message); }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  try {
    if (form.matches('[data-comment-form]')) { event.preventDefault(); const postId = form.dataset.commentForm; const value = new FormData(form).get('comentario'); await api(`/social/posts/${postId}/comentarios`, { method: 'POST', body: JSON.stringify({ comentario: value }) }); form.reset(); await showComments(postId, $(`[data-comment-area="${postId}"]`)); const countButton = form.closest('.post-card').querySelector(`.subtle-button[data-comments="${postId}"]`); const count = Number(countButton.textContent.match(/\d+/)?.[0] || 0); countButton.textContent = `Ver comentários (${count+1})`; }
    else if (form.matches('[data-chat-form]')) { event.preventDefault(); const id = form.dataset.chatForm; const text = new FormData(form).get('texto'); await api(`/mensagens/${id}`, { method: 'POST', body: JSON.stringify({ texto: text }) }); await renderChat(id); }
  } catch (error) { toast(error.message); }
});

$('#compose-form').addEventListener('submit', async event => {
  event.preventDefault(); const form = event.currentTarget; const message = $('#compose-message'); message.textContent = '';
  try { await api('/posts', { method: 'POST', body: new FormData(form) }); $('#compose-dialog').close(); form.reset(); toast('Publicação compartilhada.'); await navigate('home'); }
  catch (error) { message.textContent = error.message; }
});
$('#story-form').addEventListener('submit', async event => {
  event.preventDefault(); const form = event.currentTarget; const message = $('#story-message'); message.textContent = '';
  try { await api('/stories', { method: 'POST', body: new FormData(form) }); $('#story-dialog').close(); form.reset(); toast('Story publicado por 24 horas.'); await navigate('home'); }
  catch (error) { message.textContent = error.message; }
});

async function openStory(id) {
  const story = state.stories.find(item => Number(item.id_story) === Number(id)); if (!story) return;
  await api(`/stories/${id}/visualizar`, { method: 'POST' });
  story.visto = 1;
  const dialog = document.createElement('dialog'); dialog.className = 'story-viewer';
  dialog.innerHTML = `<button class="dialog-close" aria-label="Fechar">×</button><img src="${escapeHtml(story.imagem)}" alt="Story de ${escapeHtml(story.username)}"><p>${escapeHtml(story.username)} · ${dateLabel(story.data_criacao)}</p>${Number(story.id_usuario) === Number(state.me.id_usuario) ? `<button class="secondary-button" data-delete-story="${story.id_story}">Excluir story</button>` : ''}`;
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove()); document.body.append(dialog); dialog.showModal();
  dialog.querySelector('[data-delete-story]')?.addEventListener('click', async () => { try { await api(`/stories/${id}`, { method: 'DELETE' }); dialog.close(); toast('Story removido.'); await navigate(state.view); } catch (error) { toast(error.message); } });
}
async function openPost(id) {
  const post = await api(`/posts/${id}`); state.posts = [post, ...state.posts.filter(item => Number(item.id_post) !== Number(post.id_post))];
  const dialog = document.createElement('dialog'); dialog.className = 'post-dialog';
  dialog.innerHTML = `<button class="dialog-close" aria-label="Fechar">×</button>${renderPost(post)}`;
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close()); dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog); dialog.showModal();
}
async function showRelations(descriptor) {
  const [type,id] = descriptor.split(':'); const users = asArray(await api(`/social/usuarios/${id}/${type}`));
  const dialog = document.createElement('dialog'); dialog.className = 'dialog relation-dialog';
  dialog.innerHTML = `<button class="dialog-close" aria-label="Fechar">×</button><h2>${type === 'seguidores' ? 'Seguidores' : 'Seguindo'}</h2>${users.map(user => `<button class="relation-user" data-user-id="${user.id_usuario}">${image(user.foto_perfil,user.username,user.id_usuario)}<strong>${escapeHtml(user.username)}</strong></button>`).join('') || '<p class="empty-state">Nenhum perfil nesta lista.</p>'}`;
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close()); dialog.addEventListener('close', () => dialog.remove()); dialog.querySelectorAll('[data-user-id]').forEach(row => row.addEventListener('click', async () => { dialog.close(); state.profileId = Number(row.dataset.userId); await navigate('profile'); })); document.body.append(dialog); dialog.showModal();
}
async function editProfile() {
  const name = prompt('Nome:', state.me.nome); if (name === null) return;
  const username = prompt('Nome de usuário:', state.me.username); if (username === null) return;
  const bio = prompt('Bio:', state.me.bio || ''); if (bio === null) return;
  await api(`/usuarios/${state.me.id_usuario}`, { method: 'PUT', body: JSON.stringify({ nome: name, username, bio }) });
  state.me = await api('/usuarios/me'); toast('Perfil atualizado.'); setAvatar($('#nav-avatar'), state.me); setAvatar($('#mobile-avatar'), state.me); await navigate('profile');
}

function resetProfilePhotoDialog() {
  if (profilePhotoPreviewUrl) URL.revokeObjectURL(profilePhotoPreviewUrl);
  profilePhotoPreviewUrl = null;
  $('#profile-photo-input').value = '';
  $('#profile-photo-message').textContent = '';
  $('#profile-photo-submit').disabled = true;
  const preview = $('#profile-photo-preview');
  preview.innerHTML = state.me?.foto_perfil
    ? `<img src="${escapeHtml(state.me.foto_perfil)}" alt="Foto de perfil atual">`
    : `<span>${escapeHtml(initials())}</span>`;
}

function showProfilePhotoDialog() {
  resetProfilePhotoDialog();
  $('#profile-photo-dialog').showModal();
}

$('#profile-photo-dialog').addEventListener('close', resetProfilePhotoDialog);
$('#profile-photo-input').addEventListener('change', event => {
  const file = event.currentTarget.files?.[0];
  const message = $('#profile-photo-message');
  message.textContent = '';
  if (!file) return;

  const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!validTypes.includes(file.type)) {
    event.currentTarget.value = '';
    message.textContent = 'Escolha uma imagem JPG, JPEG, PNG ou WEBP.';
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    event.currentTarget.value = '';
    message.textContent = 'A imagem deve ter no máximo 5 MB.';
    return;
  }

  if (profilePhotoPreviewUrl) URL.revokeObjectURL(profilePhotoPreviewUrl);
  profilePhotoPreviewUrl = URL.createObjectURL(file);
  $('#profile-photo-preview').innerHTML = `<img src="${profilePhotoPreviewUrl}" alt="Prévia da nova foto de perfil">`;
  $('#profile-photo-submit').disabled = false;
});

$('#profile-photo-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = $('#profile-photo-submit');
  const message = $('#profile-photo-message');
  message.textContent = '';
  submit.disabled = true;
  try {
    const result = await api(`/usuarios/${state.me.id_usuario}/foto-perfil`, {
      method: 'PUT',
      body: new FormData(form),
    });
    state.me = { ...state.me, foto_perfil: result.foto_perfil };
    refreshCurrentAvatars();
    $('#profile-photo-dialog').close();
    toast('Foto de perfil atualizada.');
    state.profileId = state.me.id_usuario;
    await navigate('profile');
  } catch (error) {
    message.textContent = error.message;
    submit.disabled = false;
  }
});

async function init() { if (state.token) await enterApp(state.token); }
init();
