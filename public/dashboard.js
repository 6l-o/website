import { bootstrapGlobal, fetchJSON, buildAvatarUrl, buildGuildIconUrl, setupMobileSidebar } from './global.js';

const profileAvatar = document.getElementById('profileAvatar');
const profileName = document.getElementById('profileName');
const profileTag = document.getElementById('profileTag');
const guildsContainer = document.getElementById('guildsContainer');
const guildsCount = document.getElementById('guildsCount');
const sidebarNav = document.querySelector('.sidebar nav');

const mobileSidebarController = setupMobileSidebar({ sidebar: '#dashboardSidebar' });

sidebarNav?.addEventListener('click', () => {
    mobileSidebarController.close?.({ restoreFocus: false });
});

function renderGuilds(guilds) {
    guildsCount.textContent = `${guilds.length} guild${guilds.length === 1 ? '' : 's'}`;

    if (!guilds.length) {
        guildsContainer.innerHTML = '<div class="empty-state">No guilds with administrator access were found. Invite the bot to a server where you have Manage Server permissions.</div>';
        return;
    }

    guildsContainer.innerHTML = guilds.map((guild) => {
        const iconUrl = buildGuildIconUrl(guild.id, guild.icon);
        const actionLabel = guild.botInGuild ? 'Dashboard' : 'Invite Bot';
        const actionClass = guild.botInGuild ? '' : 'secondary';
        return `
            <article class="guild-card" data-guild-id="${guild.id}" data-bot="${guild.botInGuild}">
                <header>
                    <img src="${iconUrl}" alt="${guild.name} icon">
                    <div>
                        <h3 style="margin:0;">${guild.name}</h3>
                        <div style="color: var(--text-secondary); font-size: 0.9rem;">Prefix: <strong>${guild.prefix || '-'}</strong></div>
                    </div>
                </header>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span class="info-tag">${guild.botInGuild ? 'Bot connected' : 'Bot not invited'}</span>
                    <button class="${actionClass}" data-action="${guild.botInGuild ? 'dashboard' : 'invite'}">${actionLabel}</button>
                </div>
            </article>
        `;
    }).join('');
}

function handleGuildClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const card = button.closest('.guild-card');
    if (!card) return;

    const guildId = card.getAttribute('data-guild-id');
    const action = button.getAttribute('data-action');

    if (action === 'invite') {
        window.location.href = `/invite/${guildId}`;
        return;
    }

    if (action === 'dashboard') {
        const url = new URL('/dashboard/guild', window.location.origin);
        url.searchParams.set('guildId', guildId);
        window.location.href = url.toString();
    }
}
guildsContainer?.addEventListener('click', handleGuildClick);

function updateProfile(user) {
    if (!user) return;
    profileAvatar.src = buildAvatarUrl(user.id, user.avatar);
    profileName.textContent = user.globalName || user.username;
    const discriminator = user.discriminator === '0' ? `@${user.username}` : `${user.username}#${user.discriminator}`;
    profileTag.textContent = discriminator;
}

async function loadDashboard() {
    try {
        const data = await fetchJSON('/api/guilds', { loaderMessage: 'Fetching guilds...' });
        renderGuilds(data?.guilds || []);
    } catch (error) {
        console.error(error);
        guildsContainer.innerHTML = `<div class="empty-state">${error.message || 'Failed to load data.'}</div>`;
    }
}

(async () => {
    const { user } = await bootstrapGlobal({ route: 'dashboard', requireAuth: true });
    updateProfile(user);
    await loadDashboard();
})();
