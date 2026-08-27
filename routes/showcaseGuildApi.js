/**
 * Showcase Guild-Scoped API Router
 * All routes are under /api/showcase/:guildId/...
 * Ports viceshow admin.js + api.js + departments.js into one unified guild-scoped router
 */
const express = require('express');
const router = express.Router({ mergeParams: true });
const { ScUser, ScRole, ScApplication, ScApplicationTemplate, ScDepartment, ScDepartmentPoints, ScDepartmentLog, ScDutySession, ScEventLog, ScResignationRequest, ScVacationRequest, ScShowcase, ScSystemSettings, ScWeeklyManager } = require('../models/showcase');
const { sendApplicationWebhook, sendDutyWebhook, sendVacationWebhook, sendResignationWebhook } = require('../services/showcase/scWebhookService');
const { sendTemplateDM, getTemplate, getDefaultTemplates, getAllTemplateKeys, TEMPLATE_ALIASES } = require('../services/showcase/scDmService');
const { assertWebsiteGuildAccess } = require('../services/showcaseSubscriptionService');
const { guildContext, getDb } = require('../models/showcase/database');
const { getGuildRoles, getGuildMember } = require('../lib/discordApi');

const superAdminIds = (process.env.ADMIN_IDS || '').split(',').map(id => id.trim()).filter(Boolean);

// ── Guild access middleware ──
async function ensureShowcaseGuildAccess(req, res, next) {
    try {
        const { guildId } = req.params;
        if (!guildId) return res.status(400).json({ error: 'Missing guildId' });

        let entry = await assertWebsiteGuildAccess(req.user, guildId);

        // If the subscription check failed, check privileged users first, then accessMode
        if (!entry) {
            const { isSubscriptionOwner } = require('../middleware/auth');
            const discordId = req.user?.id || req.user?.discordId;
            const sa = discordId && superAdminIds.includes(discordId);
            const discordOwner = (req.user?.guilds || []).some(g => String(g.id) === String(guildId) && g.owner === true);
            const subOwner = await isSubscriptionOwner(discordId, guildId);

            if (sa || discordOwner || subOwner) {
                // Super-admin, Discord guild owner, or subscription owner — always grant access
                entry = {
                    id: guildId,
                    name: guildId,
                    isSubOwner: subOwner || discordOwner
                };
            } else {
                // Check if user is an approved admin in the guild's SQLite DB
                // (covers admins who aren't Discord guild members)
                const dbAdminCheck = discordId
                    ? await ScUser.findOne({ guildId, discordId }).populate('roles')
                    : null;
                const _dbHasAdminAccess = dbAdminCheck?.isAdmin ||
                    dbAdminCheck?.roles?.some(r => r.permissions &&
                        Object.values(r.permissions).some(v => v === true));

                if (_dbHasAdminAccess) {
                    entry = {
                        id: guildId,
                        name: guildId,
                        isSubOwner: false,
                        isDbAdmin: true
                    };
                } else {
                    // Regular user — check accessMode
                    const accessMode = await ScSystemSettings.getForGuild(guildId, 'accessMode', 'all');
                    if (accessMode === 'all') {
                        entry = {
                            id: guildId,
                            name: guildId,
                            publicAccess: true,
                            isSubOwner: false
                        };
                    } else if (accessMode === 'role') {
                        const requiredRoleIds = await ScSystemSettings.getForGuild(guildId, 'accessRoleIds', []);
                        const required = Array.isArray(requiredRoleIds) ? requiredRoleIds : (requiredRoleIds ? [requiredRoleIds] : []);
                        let hasRole = false;
                        if (required.length && discordId) {
                            const member = await getGuildMember(guildId, discordId);
                            const memberRoles = Array.isArray(member?.roles) ? member.roles : [];
                            hasRole = required.some(rid => memberRoles.includes(String(rid)));
                        }
                        const dbRoleUser = !hasRole && discordId
                            ? await ScUser.findOne({ guildId, discordId })
                            : null;
                        if (hasRole || dbRoleUser?.isAdmin) {
                            entry = { id: guildId, name: guildId, isSubOwner: false };
                        } else {
                            return res.status(403).json({ error: 'You do not have the required role to access this showcase' });
                        }
                    } else {
                        return res.status(403).json({ error: 'You do not have access to this guild showcase' });
                    }
                }
            }
        }

        req.guildId = guildId;
        req.guildEntry = entry;

        // ── Access-mode check (skip for owners / super-admins / public-pass / db-admins) ──
        const sa = isSuperAdminRaw(req);
        const owner = isGuildOwnerRaw(req);
        if (!sa && !owner && !entry.publicAccess && !entry.isDbAdmin) {
            const accessMode = await ScSystemSettings.getForGuild(guildId, 'accessMode', 'all');
            if (accessMode === 'admin') {
                // Only admins / owners / super-admins may enter – check ScUser.isAdmin or role perms
                const dbUser = await ScUser.findOne({ guildId, discordId: req.user?.id || req.user?.discordId }).populate('roles');
                const _hasAdminAccess = dbUser?.isAdmin ||
                    dbUser?.roles?.some(r => r.permissions &&
                        Object.values(r.permissions).some(v => v === true));
                if (!_hasAdminAccess) {
                    return res.status(403).json({ error: 'This showcase is restricted to administrators only' });
                }
            } else if (accessMode === 'role') {
                const requiredRoleIds = await ScSystemSettings.getForGuild(guildId, 'accessRoleIds', []);
                const required = Array.isArray(requiredRoleIds) ? requiredRoleIds : (requiredRoleIds ? [requiredRoleIds] : []);
                if (required.length) {
                    const discordId = req.user?.id || req.user?.discordId;
                    let hasRole = false;
                    if (discordId) {
                        const member = await getGuildMember(guildId, discordId);
                        const memberRoles = Array.isArray(member?.roles) ? member.roles : [];
                        hasRole = required.some(rid => memberRoles.includes(String(rid)));
                    }
                    if (!hasRole) {
                        const dbUser = discordId ? await ScUser.findOne({ guildId, discordId }) : null;
                        if (!dbUser?.isAdmin) {
                            return res.status(403).json({ error: 'You do not have the required role to access this showcase' });
                        }
                    }
                }
            }
            // accessMode === 'all' → allow everyone
        }

        guildContext.run(guildId, () => next());
    } catch (err) {
        console.error('[showcase-api] Access check error:', err);
        res.status(500).json({ error: 'Access check failed' });
    }
}
router.use(ensureShowcaseGuildAccess);

// ── Helpers ──
function gf(req) { return { guildId: req.guildId }; }

// Raw versions without req.guildEntry dependency (for use before it's set)
function isSuperAdminRaw(req) {
    const discordId = req.user?.id || req.user?.discordId;
    return discordId && superAdminIds.includes(discordId);
}
function isGuildOwnerRaw(req) {
    if (req.guildEntry?.isSubOwner) return true;
    if (!req.user?.guilds || !req.params?.guildId) return false;
    return req.user.guilds.some(g => String(g.id) === String(req.params.guildId) && g.owner === true);
}

async function loadScDbUser(req) {
    const discordId = req.user?.id || req.user?.discordId;
    if (!discordId) return null;
    return ScUser.findOne({ guildId: req.guildId, discordId }).populate('roles');
}

/**
 * Load the ScUser for the current request, auto-creating one if it doesn't exist.
 * Uses Discord OAuth data from req.user to bootstrap the record.
 */
async function getOrCreateScUser(req) {
    const discordId = req.user?.id || req.user?.discordId;
    if (!discordId) return null;
    let user = await ScUser.findOne({ guildId: req.guildId, discordId }).populate('roles');
    if (!user) {
        const sa = isSuperAdminRaw(req);
        const owner = sa || isGuildOwnerRaw(req);
        user = await ScUser.create({
            guildId: req.guildId,
            discordId,
            username: req.user.global_name || req.user.globalName || req.user.username || 'Unknown',
            globalName: req.user.global_name || req.user.globalName || req.user.username || '',
            avatar: req.user.avatar || '',
            status: owner ? 'approved' : 'pending',
            roles: [],
            isAdmin: false
        });
        user = await ScUser.findById(user._id).populate('roles');
    }
    return user;
}

function hasPermission(dbUser, isSuperAdmin, permissionKey, isOwner) {
    if (isSuperAdmin) return true;
    if (isOwner) return true;
    if (dbUser?.isAdmin) return true;
    return dbUser?.roles?.some(r => r.permissions?.[permissionKey]) || false;
}

function isSuperAdmin(req) {
    const discordId = req.user?.id || req.user?.discordId;
    return discordId && superAdminIds.includes(discordId);
}

function isGuildOwner(req) {
    // Subscription owner gets full owner rights
    if (req.guildEntry?.isSubOwner) return true;
    // Discord guild owner
    if (!req.user?.guilds || !req.guildId) return false;
    return req.user.guilds.some(g => String(g.id) === String(req.guildId) && g.owner === true);
}

function getDateRangeFromPeriod(period, customStart, customEnd) {
    const now = new Date();
    let startDate = null;
    let endDate = new Date(now);
    endDate.setHours(23, 59, 59, 999);
    switch (period) {
        case 'day': startDate = new Date(now); startDate.setHours(0, 0, 0, 0); break;
        case 'week': startDate = new Date(now); startDate.setDate(now.getDate() - 7); startDate.setHours(0, 0, 0, 0); break;
        case 'month': startDate = new Date(now); startDate.setMonth(now.getMonth() - 1); startDate.setHours(0, 0, 0, 0); break;
        case '3month': startDate = new Date(now); startDate.setMonth(now.getMonth() - 3); startDate.setHours(0, 0, 0, 0); break;
        case '6month': startDate = new Date(now); startDate.setMonth(now.getMonth() - 6); startDate.setHours(0, 0, 0, 0); break;
        case '7d': startDate = new Date(now); startDate.setDate(now.getDate() - 7); startDate.setHours(0, 0, 0, 0); break;
        case '14d': startDate = new Date(now); startDate.setDate(now.getDate() - 14); startDate.setHours(0, 0, 0, 0); break;
        case '30d': startDate = new Date(now); startDate.setDate(now.getDate() - 30); startDate.setHours(0, 0, 0, 0); break;
        case 'custom':
            if (customStart) { startDate = new Date(customStart); startDate.setHours(0, 0, 0, 0); }
            if (customEnd) { endDate = new Date(customEnd); endDate.setHours(23, 59, 59, 999); }
            break;
        default: break;
    }
    return { startDate, endDate };
}

const DEFAULT_WEEK_CONFIG = [
    { name: 'Week 1', startDay: 1,  endDay: 7  },
    { name: 'Week 2', startDay: 8,  endDay: 14 },
    { name: 'Week 3', startDay: 15, endDay: 21 },
    { name: 'Week 4', startDay: 22, endDay: 28 },
    { name: 'Week 5', startDay: 29, endDay: 31 }
];

function getWeekConfigMonthly(guildId) {
    try {
        const db = getDb(guildId);
        const row = db.prepare('SELECT value FROM system_settings WHERE key = ?').get('weekConfigMonthly');
        if (row) return JSON.parse(row.value) || {};
    } catch (e) {}
    return {};
}

function getEffectiveWeekConfig(guildId, year, month) {
    const all = getWeekConfigMonthly(guildId);
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const stored = all[key];
    return (stored && stored.length > 0) ? stored : DEFAULT_WEEK_CONFIG;
}

function getCurrentWeek(guildId) {
    const now = new Date();
    const config = guildId ? getEffectiveWeekConfig(guildId, now.getFullYear(), now.getMonth() + 1) : DEFAULT_WEEK_CONFIG;
    const day = now.getDate();
    for (let i = 0; i < config.length; i++) {
        if (day >= config[i].startDay && day <= config[i].endDay) return i + 1;
    }
    return config.length;
}

function getWeeksOfMonth(year, month, guildId) {
    const config = guildId ? getEffectiveWeekConfig(guildId, year, month) : DEFAULT_WEEK_CONFIG;
    const daysInMonth = new Date(year, month, 0).getDate();
    return config.map((w, i) => ({
        week: i + 1,
        start: w.startDay,
        end: Math.min(w.endDay, daysInMonth),
        name: w.name,
        label: `${w.name} (${w.startDay}-${Math.min(w.endDay, daysInMonth)})`
    }));
}

function userHasDeptRole(user, dept) {
    if (!user?.roles || !dept?.roles) return false;
    const deptRoleIds = dept.roles.map(r => (r._id || r).toString());
    const userRoleIds = (user.roles || []).map(r => (r._id || r).toString());
    return deptRoleIds.some(rid => userRoleIds.includes(rid));
}

function avatarUrl(user) {
    if (!user) return 'https://cdn.discordapp.com/embed/avatars/0.png';
    if (user.avatar && !user.avatar.startsWith('http')) {
        const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
        return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.${ext}?size=256`;
    }
    if (user.avatar && user.avatar.startsWith('http')) return user.avatar;
    try { return `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(user.discordId) >> 22n) % 6}.png`; }
    catch { return 'https://cdn.discordapp.com/embed/avatars/0.png'; }
}

// ============================
// PUBLIC / USER API ENDPOINTS
// ============================

// GET /me — current user info in this guild context
router.get('/me', async (req, res) => {
    try {
        const discordId = req.user?.id || req.user?.discordId;
        const user = await ScUser.findOne({ ...gf(req), discordId }).populate('roles');
        const sa = isSuperAdmin(req);
        const owner = isGuildOwner(req);
        const fullAccess = sa || owner;
        if (!user) {
            return res.json({
                authenticated: true,
                discordId,
                username: req.user.username,
                avatar: req.user.avatar ? `https://cdn.discordapp.com/avatars/${discordId}/${req.user.avatar}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
                isAdmin: fullAccess,
                isSuperAdmin: sa || owner,
                isGuildOwner: owner,
                roles: [],
                status: fullAccess ? 'approved' : 'pending',
                permissions: { canManageUsers: fullAccess, canManageRoles: fullAccess, canViewAnalytics: fullAccess, canManageSettings: fullAccess, canViewAllProfiles: fullAccess, canAccessAdminUsers: fullAccess, canDeleteUsers: fullAccess, canAccessApplications: fullAccess, canReviewApplications: fullAccess, canManageVacations: fullAccess, canManageResignations: fullAccess, canAccessRules: fullAccess, canManageRules: fullAccess },
                isNew: true,
                guildId: req.guildId
            });
        }
        const aggregatedPermissions = {};
        const permKeys = ['canManageUsers','canManageRoles','canViewAnalytics','canManageSettings','canViewAllProfiles','canAccessAdminUsers','canDeleteUsers','canAccessApplications','canReviewApplications','canManageVacations','canManageResignations','canAccessRules','canManageRules'];
        permKeys.forEach(pk => { aggregatedPermissions[pk] = fullAccess || user.isAdmin || (user.roles || []).some(r => r.permissions?.[pk]); });
        res.json({
            authenticated: true, discordId: user.discordId, username: user.username,
            avatar: user.getAvatarUrl(), isAdmin: fullAccess || user.isAdmin, isSuperAdmin: sa || owner,
            isGuildOwner: owner,
            roles: user.roles, status: user.status || 'approved', permissions: aggregatedPermissions,
            guildId: req.guildId
        });
    } catch (error) {
        console.error('[showcase-api] /me error:', error);
        res.status(500).json({ error: 'Failed to fetch user' });
    }
});

// GET /settings/public
router.get('/settings/public', async (req, res) => {
    try {
        const g = req.guildId;
        const applyFormEnabled = await ScSystemSettings.getForGuild(g, 'applyFormEnabled', false);
        const dutyClockEnabled = await ScSystemSettings.getForGuild(g, 'dutyClockEnabled', true);
        const siteName = await ScSystemSettings.getForGuild(g, 'siteName', 'Showcase');
        const siteDescription = await ScSystemSettings.getForGuild(g, 'siteDescription', 'Guild Showcase');
        const discordInvite = await ScSystemSettings.getForGuild(g, 'discordInvite', '');
        const primaryColor = await ScSystemSettings.getForGuild(g, 'primaryColor', '#a78bfa');
        const secondaryColor = await ScSystemSettings.getForGuild(g, 'secondaryColor', '#7c3aed');
        const accentColor = await ScSystemSettings.getForGuild(g, 'accentColor', '#6d28d9');
        const backgroundColor = await ScSystemSettings.getForGuild(g, 'backgroundColor', '');
        const navbarColor = await ScSystemSettings.getForGuild(g, 'navbarColor', '');
        const cardColor = await ScSystemSettings.getForGuild(g, 'cardColor', '');
        const textColor = await ScSystemSettings.getForGuild(g, 'textColor', '');
        const bannerImage = await ScSystemSettings.getForGuild(g, 'bannerImage', '');
        const logoImage = await ScSystemSettings.getForGuild(g, 'logoImage', '');
        const staffCategories = await ScSystemSettings.getForGuild(g, 'staffCategories', [
            { key: 'vice_owner_dev', label: 'Vice Owner & Dev' },
            { key: 'support', label: 'Support' },
            { key: 'partner', label: 'Partners' }
        ]);
        const titleSequence = await ScSystemSettings.getForGuild(g, 'titleSequence', []);
        const heroTexts = await ScSystemSettings.getForGuild(g, 'heroTexts', []);
        const accessMode = await ScSystemSettings.getForGuild(g, 'accessMode', 'all');
        const accessRoleIds = await ScSystemSettings.getForGuild(g, 'accessRoleIds', []);
        res.json({ applyFormEnabled, dutyClockEnabled, siteName, siteDescription, discordInvite, primaryColor, secondaryColor, accentColor, backgroundColor, navbarColor, cardColor, textColor, bannerImage, logoImage, staffCategories, titleSequence, heroTexts, accessMode, accessRoleIds });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
});

// GET /showcase (public images)
router.get('/showcase', async (req, res) => {
    try {
        const showcase = await ScShowcase.find({ ...gf(req), active: true }).sort({ order: 1 }).limit(20);
        res.json({ showcase });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch showcase' });
    }
});

// GET /app-templates/open
router.get('/app-templates/open', async (req, res) => {
    try {
        const templates = await ScApplicationTemplate.find({ ...gf(req), isOpen: true }).select('name questions isOpen').sort('order');
        res.json({ templates });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch templates' });
    }
});

// GET /apply/questions
router.get('/apply/questions', async (req, res) => {
    try {
        const { templateId } = req.query;
        if (!templateId) return res.status(400).json({ error: 'Template ID is required' });
        const template = await ScApplicationTemplate.findOne({ _id: templateId, ...gf(req) });
        if (!template) return res.status(404).json({ error: 'Template not found' });
        if (!template.isOpen) return res.status(403).json({ error: 'Application is currently closed' });
        res.json({ questions: template.questions || [], templateName: template.name });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch questions' });
    }
});

// POST /apply
router.post('/apply', async (req, res) => {
    try {
        const { templateId, answers } = req.body;
        if (!templateId || !answers || !Array.isArray(answers)) return res.status(400).json({ error: 'Template ID and answers required' });
        const template = await ScApplicationTemplate.findOne({ _id: templateId, ...gf(req) });
        if (!template) return res.status(404).json({ error: 'Template not found' });
        if (!template.isOpen) return res.status(403).json({ error: 'Application is currently closed' });
        const userDiscordId = req.user.id || req.user.discordId;
        const existing = await ScApplication.findOne({ ...gf(req), discordId: userDiscordId, templateId, status: 'pending' });
        if (existing) return res.status(400).json({ error: 'You already have a pending application for this template' });
        const questions = template.questions || [];
        const formattedAnswers = answers.map((answer, index) => ({ question: questions[index] || `Question ${index + 1}`, answer }));
        const application = await ScApplication.create({ ...gf(req), discordId: userDiscordId, username: req.user.username, avatar: req.user.avatar, templateId, answers: formattedAnswers });
        sendApplicationWebhook(req.guildId, { status: 'pending', username: req.user.username, discordId: userDiscordId, avatar: req.user.avatar, answers: formattedAnswers, webhookOverrideUrl: template.webhookPending || '' });
        res.status(201).json({ success: true, applicationId: application._id });
    } catch (error) {
        console.error('[showcase-api] Apply error:', error);
        res.status(500).json({ error: 'Failed to submit application' });
    }
});

// GET /profile
router.get('/profile', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user) return res.status(401).json({ error: 'Not authenticated' });
        const sa = isSuperAdmin(req);
        const owner = isGuildOwner(req);
        const fullAccess = sa || owner;
        const aggregatedPermissions = {};
        const permKeys = ['canManageUsers','canManageRoles','canViewAnalytics','canManageSettings','canViewAllProfiles','canAccessAdminUsers','canDeleteUsers','canAccessApplications','canReviewApplications','canManageVacations','canManageResignations','canAccessRules','canManageRules'];
        permKeys.forEach(pk => { aggregatedPermissions[pk] = fullAccess || user.isAdmin || (user.roles || []).some(r => r.permissions?.[pk]); });
        res.json({
            _id: user._id, discordId: user.discordId, username: user.username, avatar: user.getAvatarUrl(),
            roles: user.roles, isAdmin: fullAccess || user.isAdmin, isSuperAdmin: sa || owner, isGuildOwner: owner,
            status: user.status || 'approved', permissions: aggregatedPermissions,
            dutyHours: user.dutyHours, earnings: user.earnings, isOnDuty: user.isOnDuty,
            citizenId: user.citizenId || '', characterName: user.characterName || '',
            warningPoints: user.warningPoints || 0, strikePoints: user.strikePoints || 0,
            createdAt: user.createdAt, guildId: req.guildId
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});

// GET /profile/stats
router.get('/profile/stats', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user) return res.status(401).json({ error: 'Not authenticated' });
        const { period = 'all', customStart, customEnd } = req.query;
        if (period === 'all') return res.json({ dutyHours: user.dutyHours || 0, earnings: user.earnings || 0, period: 'all' });
        const { startDate, endDate } = getDateRangeFromPeriod(period, customStart, customEnd);
        if (!startDate) return res.json({ dutyHours: user.dutyHours || 0, earnings: user.earnings || 0, period });
        const stats = ScDutySession.sumByUser(req.guildId, user._id, startDate, endDate);
        res.json({ dutyHours: stats.totalHours, earnings: stats.totalEarnings, period, startDate, endDate });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch profile stats' });
    }
});

// POST /duty/toggle
router.post('/duty/toggle', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user || (user.roles || []).length === 0) return res.status(403).json({ error: 'You must have a role to clock in/out' });
        if (!user.isOnDuty) {
            const dutyClockEnabled = await ScSystemSettings.getForGuild(req.guildId, 'dutyClockEnabled', true);
            if (!dutyClockEnabled) return res.status(403).json({ error: 'Clock on duty is currently disabled' });
        }
        await user.populate('roles');
        const roleNames = user.roles.map(r => r.name);
        if (user.isOnDuty) {
            const duration = (Date.now() - user.lastDutyStart.getTime()) / (1000 * 60 * 60);
            user.dutyHours += duration;
            const maxRate = Math.max(...user.roles.map(r => r.hourlyRate || 0));
            const sessionEarnings = duration * maxRate;
            user.earnings += sessionEarnings;
            await ScDutySession.findOneAndUpdate({ guildId: req.guildId, userId: user._id, status: 'active' }, { endTime: new Date(), hours: duration, earnings: sessionEarnings, hourlyRate: maxRate, status: 'completed' });
            user.isOnDuty = false;
            user.lastDutyStart = null;
            await user.save();
            sendDutyWebhook(req.guildId, { action: 'clockOut', username: user.username, discordId: user.discordId, avatar: user.avatar, roles: roleNames, duration, earnings: sessionEarnings, totalHours: user.dutyHours, totalEarnings: user.earnings });
        } else {
            const maxRate = Math.max(...user.roles.map(r => r.hourlyRate || 0));
            await ScDutySession.create({ guildId: req.guildId, userId: user._id, discordId: user.discordId, startTime: new Date(), hourlyRate: maxRate, status: 'active' });
            user.isOnDuty = true;
            user.lastDutyStart = new Date();
            await user.save();
            sendDutyWebhook(req.guildId, { action: 'clockIn', username: user.username, discordId: user.discordId, avatar: user.avatar, roles: roleNames });
        }
        res.json({ isOnDuty: user.isOnDuty, dutyHours: user.dutyHours, earnings: user.earnings });
    } catch (error) {
        res.status(500).json({ error: 'Failed to toggle duty' });
    }
});

// GET /staff
router.get('/staff', async (req, res) => {
    try {
        const defaultCategories = [
            { key: 'vice_owner_dev', label: 'Vice Owner & Dev' },
            { key: 'support', label: 'Support' },
            { key: 'partner', label: 'Partners' }
        ];
        const staffCategories = await ScSystemSettings.getForGuild(req.guildId, 'staffCategories', defaultCategories);
        const result = {};
        for (const cat of staffCategories) {
            const users = await ScUser.find({ ...gf(req), staffCategory: cat.key, status: 'approved' }).populate('roles').select('username globalName avatar discordId roles staffCategory').lean();
            result[cat.key] = users.map(u => ({ username: u.globalName || u.username || 'Unknown', avatar: avatarUrl(u), category: u.staffCategory, roleName: u.roles?.[0]?.name || cat.label }));
        }
        res.json({ categories: staffCategories, staff: result });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch staff' });
    }
});

// GET /stats/public
router.get('/stats/public', async (req, res) => {
    try {
        const totalMembers = await ScUser.countDocuments({ ...gf(req), status: 'approved' });
        const totalRoles = await ScRole.countDocuments(gf(req));
        const totalHours = ScUser.sumField(req.guildId, 'dutyHours', { status: 'approved' });
        const onDutyCount = await ScUser.countDocuments({ ...gf(req), isOnDuty: true });
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1;
        const monthlyPointsAgg = ScDepartmentPoints.topUsersByMonth(req.guildId, year, month, 3);
        const topUserIds = monthlyPointsAgg.map(p => p._id);
        const topUsersData = await ScUser.find({ _id: { $in: topUserIds }, ...gf(req), status: 'approved' }).populate('roles').lean();
        const userMap = {};
        topUsersData.forEach(u => { userMap[u._id.toString()] = u; });
        const topUsers = monthlyPointsAgg.map(p => {
            const user = userMap[p._id?.toString()];
            if (!user) return null;
            return { username: user.globalName || user.username, avatar: avatarUrl(user), role: user.roles?.[0]?.name || 'Member', totalPoints: Math.round(p.totalPoints || 0) };
        }).filter(Boolean);
        res.json({ members: totalMembers, roles: totalRoles, hours: totalHours, onDuty: onDutyCount, topUsers });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// GET /roles
router.get('/roles', async (req, res) => {
    try {
        const roles = await ScRole.find(gf(req)).sort('order').lean();
        res.json({ roles: roles.map(r => ({ _id: r._id, name: r.name, icon: r.icon, color: r.color, order: r.order })) });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch roles' });
    }
});

// GET /my-departments
router.get('/my-departments', async (req, res) => {
    try {
        const [user, allDepts] = await Promise.all([
            getOrCreateScUser(req),
            ScDepartment.find({ ...gf(req), active: true }).populate('roles').lean()
        ]);
        if (!user) return res.status(401).json({ error: 'Not authenticated' });
        const userRoleIds = (user.roles || []).map(r => r._id.toString());
        const myDepts = allDepts.filter(dept => (dept.roles || []).some(r => userRoleIds.includes(r._id.toString())));
        if (myDepts.length === 0) return res.json({ departments: [] });
        const now = new Date();
        const year = now.getFullYear(); const month = now.getMonth() + 1; const week = getCurrentWeek(req.guildId);
        const deptIds = myDepts.map(d => d._id);
        const pointRecords = await ScDepartmentPoints.find({ ...gf(req), departmentId: { $in: deptIds }, userId: user._id, year, month, week }).lean();
        const pointsMap = {};
        pointRecords.forEach(pr => { pointsMap[pr.departmentId.toString()] = pr.points instanceof Map ? Object.fromEntries(pr.points) : (pr.points || {}); });
        const result = myDepts.map(dept => {
            const deptRoleIds = (dept.roles || []).map(r => r._id.toString());
            const userDeptRoles = user.roles.filter(r => deptRoleIds.includes(r._id.toString()));
            const highestRole = userDeptRoles.sort((a, b) => (a.order || 999) - (b.order || 999))[0];
            const points = pointsMap[dept._id.toString()] || {};
            const totalPoints = Object.values(points).reduce((s, v) => s + (Number(v) || 0), 0);
            return { department: { _id: dept._id, name: dept.name, icon: dept.icon, color: dept.color, description: dept.description, pointFields: dept.pointFields || [] }, role: highestRole ? { name: highestRole.name, color: highestRole.color, icon: highestRole.icon } : null, points, totalPoints, week, month, year };
        });
        res.json({ departments: result });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch departments' });
    }
});

// GET /my-points
router.get('/my-points', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user) return res.status(401).json({ error: 'Not authenticated' });
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const week = parseInt(req.query.week) || getCurrentWeek(req.guildId);
        const allDepts = await ScDepartment.find({ ...gf(req), active: true, showPointsOnProfile: true }).populate('roles').lean();
        if (allDepts.length === 0) return res.json({ departments: [] });
        const deptIds = allDepts.map(d => d._id);
        const pointRecords = await ScDepartmentPoints.find({ ...gf(req), departmentId: { $in: deptIds }, userId: user._id, year, month, week }).lean();
        const pointsMap = {};
        pointRecords.forEach(pr => { pointsMap[pr.departmentId.toString()] = pr.points instanceof Map ? Object.fromEntries(pr.points) : (pr.points || {}); });
        const result = allDepts.map(dept => {
            const points = pointsMap[dept._id.toString()] || {};
            const totalPoints = Object.values(points).reduce((s, v) => s + (Number(v) || 0), 0);
            return { department: { _id: dept._id, name: dept.name, icon: dept.icon, color: dept.color, description: dept.description, pointFields: dept.pointFields || [] }, points, totalPoints, week, month, year };
        });
        res.json({ departments: result });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch points' });
    }
});

// GET /departments/:id/members (public view)
router.get('/departments/:id/members', async (req, res) => {
    try {
        const dbUser = await loadScDbUser(req);
        if (!dbUser || dbUser.status !== 'approved') return res.status(403).json({ error: 'Not approved' });
        const { id } = req.params;
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const week = parseInt(req.query.week) || getCurrentWeek(req.guildId);
        const dept = await ScDepartment.findOne({ _id: id, ...gf(req) }).populate('roles').lean();
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        const deptRoleIds = (dept.roles || []).map(r => r._id.toString());
        const allApproved = await ScUser.find({ ...gf(req), status: 'approved' }).populate('roles').lean();
        const members = allApproved.filter(m => (m.roles || []).some(r => deptRoleIds.includes(r._id.toString())));
        const memberIds = members.map(m => m._id);
        const pointRecords = await ScDepartmentPoints.find({ ...gf(req), departmentId: id, userId: { $in: memberIds }, year, month, week }).lean();
        const pointsMap = {};
        pointRecords.forEach(pr => { pointsMap[pr.userId.toString()] = pr.points instanceof Map ? Object.fromEntries(pr.points) : (pr.points || {}); });
        const formatted = members.map(m => {
            const memberDeptRoles = (m.roles || []).filter(r => deptRoleIds.includes(r._id.toString()));
            const highestRole = memberDeptRoles.sort((a, b) => (a.order || 999) - (b.order || 999))[0];
            return { _id: m._id, discordId: m.discordId, username: m.username, globalName: m.globalName, avatar: avatarUrl(m), roles: (m.roles || []).sort((a, b) => (a.order ?? 999) - (b.order ?? 999)), deptRole: highestRole || null, deptRoleOrder: highestRole?.order ?? 999, points: pointsMap[m._id.toString()] || {} };
        }).sort((a, b) => { if (!a.roles?.length && !b.roles?.length) return 0; if (!a.roles?.length) return 1; if (!b.roles?.length) return -1; return Math.min(...a.roles.map(r => r.order ?? 999)) - Math.min(...b.roles.map(r => r.order ?? 999)); });
        res.json({ members: formatted, department: dept, currentWeek: { year, month, week } });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch dept members' });
    }
});

// PUT /departments/:id (public — dept role user edit)
router.put('/departments/:id', async (req, res) => {
    try {
        const user = await loadScDbUser(req);
        if (!user || user.status !== 'approved') return res.status(403).json({ error: 'Not approved' });
        await user.populate('roles');
        const dept = await ScDepartment.findOne({ _id: req.params.id, ...gf(req) }).populate('roles');
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        const sa = isSuperAdmin(req);
        if (!sa && !user.isAdmin && !userHasDeptRole(user, dept)) return res.status(403).json({ error: 'No access' });
        const { name, description, icon, color, roles, pointFields, showPointsOnProfile } = req.body;
        if (pointFields && pointFields.length > 5) return res.status(400).json({ error: 'Maximum 5 point fields' });
        const updateFields = {};
        if (name) updateFields.name = name;
        if (description !== undefined) updateFields.description = description;
        if (icon) updateFields.icon = icon;
        if (color) updateFields.color = color;
        if (roles) updateFields.roles = roles;
        if (pointFields) updateFields.pointFields = pointFields.map(pf => ({ name: pf.name, key: pf.key || pf.name.toLowerCase().replace(/\s+/g, '_') }));
        if (typeof showPointsOnProfile === 'boolean') updateFields.showPointsOnProfile = showPointsOnProfile;
        const updated = await ScDepartment.findByIdAndUpdate(req.params.id, updateFields, { new: true }).populate('roles');
        res.json({ department: updated });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update department' });
    }
});

// PUT /departments/:id/points (public — dept role user edit)
router.put('/departments/:id/points', async (req, res) => {
    try {
        const user = await loadScDbUser(req);
        if (!user || user.status !== 'approved') return res.status(403).json({ error: 'Not approved' });
        await user.populate('roles');
        const dept = await ScDepartment.findOne({ _id: req.params.id, ...gf(req) }).populate('roles');
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        const sa = isSuperAdmin(req);
        if (!sa && !user.isAdmin && !userHasDeptRole(user, dept)) return res.status(403).json({ error: 'No access' });
        const { userId, year, month, week, points } = req.body;
        const targetUser = await ScUser.findById(userId);
        if (!targetUser) return res.status(404).json({ error: 'User not found' });
        const record = await ScDepartmentPoints.findOneAndUpdate(
            { guildId: req.guildId, departmentId: req.params.id, userId, year, month, week },
            { guildId: req.guildId, departmentId: req.params.id, userId, discordId: targetUser.discordId, year, month, week, points, updatedBy: user._id, updatedByName: user.username },
            { upsert: true, new: true }
        );
        res.json({ success: true, record });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update points' });
    }
});

// GET /departments/:id/logs
router.get('/departments/:id/logs', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const filter = { guildId: req.guildId, departmentId: req.params.id };
        if (req.query.search) { const s = req.query.search; filter.$or = [{ targetName: { $regex: s } }, { performedByName: { $regex: s } }, { description: { $regex: s } }]; }
        const [logs, total] = await Promise.all([
            ScDepartmentLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            ScDepartmentLog.countDocuments(filter)
        ]);
        res.json({ logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (err) {
        console.error('[showcase-api] GET /departments/:id/logs error:', err);
        res.status(500).json({ error: 'Failed to fetch logs' });
    }
});

// Analytics
router.get('/analytics/weekly-points', async (req, res) => {
    try {
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const week = parseInt(req.query.week) || getCurrentWeek(req.guildId);
        const departments = await ScDepartment.find({ ...gf(req), active: true, showPointsOnProfile: true }).sort('order').lean();
        // Fetch all point records for all depts in one query
        const deptIds = departments.map(d => d._id);
        const allPointRecords = await ScDepartmentPoints.find({ ...gf(req), departmentId: { $in: deptIds }, year, month, week }).lean();
        // Collect all user IDs needed across all depts
        const allUserIds = [...new Set(allPointRecords.map(pr => pr.userId?.toString()).filter(Boolean))];
        const usersArr = await ScUser.find({ _id: { $in: allUserIds } }).select('username globalName avatar discordId').lean();
        const userMap = {};
        usersArr.forEach(u => { userMap[u._id.toString()] = u; });
        const results = departments.map(dept => {
            const deptRecords = allPointRecords.filter(pr => pr.departmentId.toString() === dept._id.toString());
            const userTotals = {};
            deptRecords.forEach(pr => { const uid = pr.userId.toString(); const pts = pr.points instanceof Map ? Object.fromEntries(pr.points) : (pr.points || {}); userTotals[uid] = (userTotals[uid] || 0) + Object.values(pts).reduce((s, v) => s + (v || 0), 0); });
            const topUsers = Object.entries(userTotals).sort((a, b) => b[1] - a[1]).slice(0, 3)
                .map(([uid, total]) => { const user = userMap[uid]; if (!user) return null; return { userId: uid, username: user.globalName || user.username, avatar: avatarUrl(user), totalPoints: total }; })
                .filter(Boolean);
            return { department: { id: dept._id, name: dept.name, icon: dept.icon, color: dept.color }, topUsers };
        });
        const weeks = getWeeksOfMonth(year, month, req.guildId);
        res.json({ results, weeks, currentWeek: { year, month, week } });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch weekly points' });
    }
});

router.get('/analytics/weekly-manager', async (req, res) => {
    try {
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const week = parseInt(req.query.week) || getCurrentWeek(req.guildId);
        const [departments, allManagers] = await Promise.all([
            ScDepartment.find({ ...gf(req), active: true, showPointsOnProfile: true }).sort('order').lean(),
            ScWeeklyManager.find({ ...gf(req), year, month, week }).sort('rank').lean()
        ]);
        const mgrUserIds = [...new Set(allManagers.map(m => m.userId?.toString()).filter(Boolean))];
        const mgrUsers = await ScUser.find({ _id: { $in: mgrUserIds } }).select('username globalName avatar discordId').lean();
        const mgrUserMap = {};
        mgrUsers.forEach(u => { mgrUserMap[u._id.toString()] = u; });
        const results = departments.map(dept => {
            const managers = allManagers
                .filter(m => m.departmentId.toString() === dept._id.toString())
                .map(mgr => { const user = mgrUserMap[mgr.userId?.toString()]; return { ...mgr, username: user?.globalName || user?.username || mgr.username, avatar: avatarUrl(user) }; });
            return { department: { id: dept._id, name: dept.name, icon: dept.icon, color: dept.color }, managers };
        });
        const weeks = getWeeksOfMonth(year, month, req.guildId);
        res.json({ results, weeks, currentWeek: { year, month, week } });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch weekly manager' });
    }
});

router.get('/analytics/admin-of-month', async (req, res) => {
    try {
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const [eligibleDepts, allPointRecords] = await Promise.all([
            ScDepartment.find({ ...gf(req), active: true, showPointsOnProfile: true }).select('_id name icon color').lean(),
            ScDepartmentPoints.find({ guildId: req.guildId, year, month }).lean()
        ]);
        const eligibleDeptIds = new Set(eligibleDepts.map(d => d._id.toString()));
        const deptMap = {};
        eligibleDepts.forEach(d => { deptMap[d._id.toString()] = { name: d.name, icon: d.icon, color: d.color }; });
        const filtered = allPointRecords.filter(pr => eligibleDeptIds.has(pr.departmentId?.toString()));
        const userTotals = {};
        const userDeptBreakdown = {};
        filtered.forEach(pr => {
            const uid = pr.userId.toString();
            const did = pr.departmentId.toString();
            const pts = pr.points instanceof Map ? Object.fromEntries(pr.points) : (pr.points || {});
            const sum = Object.values(pts).reduce((s, v) => s + (v || 0), 0);
            userTotals[uid] = (userTotals[uid] || 0) + sum;
            if (!userDeptBreakdown[uid]) userDeptBreakdown[uid] = {};
            userDeptBreakdown[uid][did] = (userDeptBreakdown[uid][did] || 0) + sum;
        });
        const sorted = Object.entries(userTotals).sort((a, b) => b[1] - a[1]).slice(0, 10);
        const topUserIds = sorted.map(([uid]) => uid);
        const usersArr = await ScUser.find({ _id: { $in: topUserIds } }).select('username globalName avatar discordId').lean();
        const userMap = {};
        usersArr.forEach(u => { userMap[u._id.toString()] = u; });
        const leaderboard = sorted.map(([uid, total], i) => {
            const user = userMap[uid];
            if (!user) return null;
            return { rank: i + 1, userId: uid, username: user.globalName || user.username, avatar: avatarUrl(user), totalPoints: total, departmentBreakdown: userDeptBreakdown[uid] || {} };
        }).filter(Boolean);
        res.json({ leaderboard, departments: deptMap, period: { year, month } });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch admin of month' });
    }
});

router.get('/departments/analytics/latest', async (req, res) => {
    try {
        const dbUser = await loadScDbUser(req);
        if (!dbUser || dbUser.status !== 'approved') return res.status(403).json({ error: 'Access denied' });
        const now = new Date();
        const year = now.getFullYear(); const month = now.getMonth() + 1; const week = getCurrentWeek(req.guildId);
        const depts = await ScDepartment.find({ ...gf(req), active: true }).lean();
        const deptMap = {};
        depts.forEach(d => { deptMap[d._id.toString()] = d; });
        // Admin of Month
        const monthlyPoints = ScDepartmentPoints.topUsersByMonth(req.guildId, year, month, 10);
        const userIds = monthlyPoints.map(p => p._id);
        const usersData = await ScUser.find({ _id: { $in: userIds } }).populate('roles', 'name color icon').select('username globalName avatar discordId roles').lean();
        const userMap = {};
        usersData.forEach(u => { userMap[u._id.toString()] = u; });
        const adminOfMonth = monthlyPoints.map((p, idx) => {
            const u = userMap[p._id.toString()];
            if (!u) return null;
            return { rank: idx + 1, username: u.globalName || u.username, avatar: avatarUrl(u), roles: (u.roles || []).map(r => ({ name: r.name, color: r.color })), totalPoints: Math.round(p.totalPoints) };
        }).filter(Boolean);
        // Weekly Managers
        const wms = await ScWeeklyManager.find({ guildId: req.guildId, year, month, week }).populate('userId', 'username globalName avatar discordId').lean();
        const wmByDept = {};
        wms.forEach(wm => { const dId = wm.departmentId.toString(); if (!wmByDept[dId]) wmByDept[dId] = []; const u = wm.userId; wmByDept[dId].push({ rank: wm.rank, username: u?.globalName || u?.username || wm.username, avatar: avatarUrl(u) }); });
        const weeklyManagers = Object.entries(wmByDept).map(([deptId, managers]) => { const dept = deptMap[deptId]; if (!dept) return null; return { department: { _id: deptId, name: dept.name, icon: dept.icon, color: dept.color }, managers: managers.sort((a, b) => a.rank - b.rank) }; }).filter(Boolean);
        res.json({ adminOfMonth, weeklyManagers, year, month, week });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch analytics' });
    }
});

// Vacation endpoints
router.get('/my-vacations', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user) return res.status(401).json({ error: 'Not authenticated' });
        const requests = await ScVacationRequest.find({ ...gf(req), userId: user._id }).sort({ createdAt: -1 }).lean();
        res.json({ requests });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch vacation requests' });
    }
});

router.post('/vacations', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user || user.status !== 'approved') return res.status(403).json({ error: 'Not approved' });
        const { startDate, endDate, reason } = req.body;
        if (!startDate || !endDate || !reason) return res.status(400).json({ error: 'All fields required' });
        const vacation = await ScVacationRequest.create({ ...gf(req), userId: user._id, discordId: user.discordId, username: user.globalName || user.username, type: 'vacation', startDate: new Date(startDate), endDate: new Date(endDate), reason });
        sendVacationWebhook(req.guildId, { status: 'pending', username: vacation.username, discordId: vacation.discordId, avatar: user.avatar, type: 'vacation', startDate, endDate, reason }).catch(() => {});
        res.status(201).json({ success: true, request: vacation });
    } catch (err) {
        res.status(500).json({ error: 'Failed to submit vacation request' });
    }
});

router.get('/my-vacation-status', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user) return res.status(401).json({ error: 'Not authenticated' });
        const now = new Date();
        const active = await ScVacationRequest.findOne({ ...gf(req), userId: user._id, type: 'vacation', status: 'approved', endDate: { $gte: now } }).sort({ startDate: -1 }).lean();
        res.json({ active: active || null });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch vacation status' });
    }
});

router.post('/vacations/cut-active', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user || user.status !== 'approved') return res.status(403).json({ error: 'Not approved' });
        const now = new Date();
        const active = await ScVacationRequest.findOne({ ...gf(req), userId: user._id, type: 'vacation', status: 'approved', endDate: { $gte: now } }).sort({ startDate: -1 });
        if (!active) return res.status(404).json({ error: 'No active vacation found' });
        const originalEnd = active.endDate;
        active.endDate = now;
        active.reviewNote = (active.reviewNote ? active.reviewNote + ' | ' : '') + 'Cut short by user on ' + now.toLocaleDateString();
        await active.save();
        await ScEventLog.create({ guildId: req.guildId, action: 'vacation_cut', targetId: user._id, targetName: user.globalName || user.username, targetDiscordId: user.discordId, performedBy: user._id, performedByName: user.globalName || user.username, performedByDiscordId: user.discordId, description: `User cut vacation short (original end: ${originalEnd.toLocaleDateString()})`, ipAddress: req.ip });
        sendVacationWebhook(req.guildId, { status: 'approved', username: active.username, discordId: active.discordId, avatar: user.avatar, type: 'cut', startDate: active.startDate?.toLocaleDateString(), endDate: now.toLocaleDateString(), reason: 'Cut short by user', reviewedBy: 'Self', reviewNote: `Original end: ${originalEnd.toLocaleDateString()}` }).catch(() => {});
        sendTemplateDM(req.guildId, active.discordId, 'dm_vacation_cut', { username: active.username, status: 'cut', startDate: active.startDate?.toLocaleDateString() || '', endDate: originalEnd.toLocaleDateString(), note: `Original end: ${originalEnd.toLocaleDateString()}`, reason: 'Cut short by user', type: 'cut', date: now.toLocaleDateString() }).catch(() => {});
        res.json({ success: true, message: 'Vacation cut successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to cut vacation' });
    }
});

// Resignation endpoints
router.get('/my-resignations', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user) return res.status(401).json({ error: 'Not authenticated' });
        const requests = await ScResignationRequest.find({ ...gf(req), userId: user._id }).sort({ createdAt: -1 }).lean();
        res.json({ requests });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch resignation requests' });
    }
});

router.post('/resignations', async (req, res) => {
    try {
        const user = await getOrCreateScUser(req);
        if (!user || user.status !== 'approved') return res.status(403).json({ error: 'Not approved' });
        const { reason } = req.body;
        if (!reason) return res.status(400).json({ error: 'Reason required' });
        const existing = await ScResignationRequest.findOne({ ...gf(req), userId: user._id, status: 'pending' });
        if (existing) return res.status(400).json({ error: 'You already have a pending resignation' });
        const resignation = await ScResignationRequest.create({ ...gf(req), userId: user._id, discordId: user.discordId, username: user.globalName || user.username, reason });
        sendResignationWebhook(req.guildId, { status: 'pending', username: resignation.username, discordId: resignation.discordId, avatar: user.avatar, reason }).catch(() => {});
        res.status(201).json({ success: true, request: resignation });
    } catch (err) {
        res.status(500).json({ error: 'Failed to submit resignation' });
    }
});

// ============================
// ADMIN API ENDPOINTS
// ============================

// Admin middleware — checks if caller is admin/superadmin for this guild
async function requireGuildAdmin(req, res, next) {
    try {
        const dbUser = await loadScDbUser(req);
        const sa = isSuperAdmin(req);
        const owner = isGuildOwner(req);
        if (!sa && !owner && !dbUser?.isAdmin) {
            // Check role permissions for at least one admin-level permission
            const hasAnyPerm = dbUser?.roles?.some(r => r.permissions && Object.values(r.permissions.toJSON ? r.permissions.toJSON() : r.permissions).some(v => v === true));
            if (!hasAnyPerm) return res.status(403).json({ error: 'Forbidden - Admin access required' });
        }
        req.scDbUser = dbUser;
        req.scIsSuperAdmin = sa;
        req.scIsGuildOwner = owner;
        next();
    } catch (err) {
        res.status(500).json({ error: 'Admin check failed' });
    }
}

// Helper
function requirePerm(permKey) {
    return async (req, res, next) => {
        if (!req.scDbUser) { req.scDbUser = await loadScDbUser(req); req.scIsSuperAdmin = isSuperAdmin(req); req.scIsGuildOwner = isGuildOwner(req); }
        if (hasPermission(req.scDbUser, req.scIsSuperAdmin, permKey, req.scIsGuildOwner)) return next();
        return res.status(403).json({ error: 'Forbidden' });
    };
}

function requireFullAdmin2(req, res, next) {
    if (req.scIsSuperAdmin || req.scIsGuildOwner || req.scDbUser?.isAdmin) return next();
    return res.status(403).json({ error: 'Forbidden - Full admin access required' });
}

// ===== Admin Users =====
router.get('/admin/users', requireGuildAdmin, requirePerm('canAccessAdminUsers'), async (req, res) => {
    try {
        const { search, status, role, page = 1, limit = 20, sort = '-createdAt', earningsPeriod = 'all', customStart, customEnd } = req.query;
        const filter = { ...gf(req) };
        if (search) filter.$or = [{ username: { $regex: search, $options: 'i' } }, { discordId: { $regex: search, $options: 'i' } }, { globalName: { $regex: search, $options: 'i' } }];
        if (status && status !== 'all') filter.status = status;
        if (role && role !== 'all') { if (role === 'none') filter.roles = { $size: 0 }; else filter.roles = role; }
        const total = await ScUser.countDocuments(filter);
        const users = await ScUser.find(filter).populate('roles').sort(sort).skip((page - 1) * limit).limit(parseInt(limit)).lean();
        const { startDate, endDate } = getDateRangeFromPeriod(earningsPeriod, customStart, customEnd);
        const earningsMap = {}; const hoursMap = {};
        if (earningsPeriod !== 'all' && startDate) {
            const sessions = ScDutySession.sumByPeriod(req.guildId, startDate, endDate);
            sessions.forEach(s => { earningsMap[s._id] = s.totalEarnings; hoursMap[s._id] = s.totalHours; });
        }
        const formattedUsers = users.map(user => {
            const userId = user._id.toString();
            return { _id: user._id, discordId: user.discordId, username: user.username, globalName: user.globalName, avatar: avatarUrl(user), roles: user.roles || [], isAdmin: user.isAdmin, status: user.status, dutyHours: earningsPeriod !== 'all' ? (hoursMap[userId] || 0) : user.dutyHours, earnings: earningsPeriod !== 'all' ? (earningsMap[userId] || 0) : user.earnings, totalDutyHours: user.dutyHours, totalEarnings: user.earnings, isOnDuty: user.isOnDuty, staffCategory: user.staffCategory || 'none', citizenId: user.citizenId || '', characterName: user.characterName || '', warningPoints: user.warningPoints || 0, strikePoints: user.strikePoints || 0, createdAt: user.createdAt };
        });
        res.json({ users: formattedUsers, pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) }, earningsPeriod });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// Add user
router.post('/admin/users', requireGuildAdmin, requirePerm('canAccessAdminUsers'), async (req, res) => {
    try {
        const { discordId, username, isAdmin = false, status = 'approved' } = req.body;
        if (!discordId) return res.status(400).json({ error: 'Discord ID is required' });
        const existing = await ScUser.findOne({ ...gf(req), discordId });
        if (existing) return res.status(400).json({ error: 'User already exists' });
        const user = await ScUser.create({ ...gf(req), discordId, username: username || `User_${discordId.slice(-4)}`, isAdmin, status });
        const adminDiscordId = req.user?.id || req.user?.discordId;
        const adminUser = adminDiscordId ? await ScUser.findOne({ ...gf(req), discordId: adminDiscordId }) : null;
        await ScEventLog.create({ ...gf(req), action: 'user_created', targetType: 'user', targetId: user._id, targetName: user.username, targetDiscordId: user.discordId, performedBy: adminUser?._id, performedByName: adminUser?.username || 'System', performedByDiscordId: adminDiscordId, changes: [{ field: 'discordId', oldValue: null, newValue: discordId }, { field: 'username', oldValue: null, newValue: user.username }, { field: 'status', oldValue: null, newValue: status }], description: `User ${user.username} was created`, ipAddress: req.ip });
        res.status(201).json({ user: user.toPublicJSON() });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create user' });
    }
});

// Update user
router.put('/admin/users/:id', requireGuildAdmin, requirePerm('canAccessAdminUsers'), async (req, res) => {
    try {
        const oldUser = await ScUser.findById(req.params.id).populate('roles');
        if (!oldUser || oldUser.guildId !== req.guildId) return res.status(404).json({ error: 'User not found' });
        const { isAdmin, status, notes, dutyHours, earnings, staffCategory, username, citizenId, characterName, warningPoints, strikePoints } = req.body;
        const updateFields = {};
        const changes = [];
        if (typeof isAdmin === 'boolean' && isAdmin !== oldUser.isAdmin) {
            if (!req.scIsSuperAdmin && !req.scIsGuildOwner) return res.status(403).json({ error: 'Only super admins can change admin access' });
            updateFields.isAdmin = isAdmin; changes.push({ field: 'isAdmin', oldValue: oldUser.isAdmin, newValue: isAdmin });
        }
        if (status && status !== oldUser.status) { updateFields.status = status; changes.push({ field: 'status', oldValue: oldUser.status, newValue: status }); }
        if (notes !== undefined && notes !== oldUser.notes) { updateFields.notes = notes; changes.push({ field: 'notes', oldValue: oldUser.notes, newValue: notes }); }
        if (typeof dutyHours === 'number' && dutyHours !== oldUser.dutyHours) { updateFields.dutyHours = dutyHours; changes.push({ field: 'dutyHours', oldValue: oldUser.dutyHours, newValue: dutyHours }); }
        if (typeof earnings === 'number' && earnings !== oldUser.earnings) { updateFields.earnings = earnings; changes.push({ field: 'earnings', oldValue: oldUser.earnings, newValue: earnings }); }
        if (username && username !== oldUser.username) { updateFields.username = username; changes.push({ field: 'username', oldValue: oldUser.username, newValue: username }); }
        if (staffCategory && staffCategory !== oldUser.staffCategory) {
            if (!req.scIsSuperAdmin && !req.scIsGuildOwner) return res.status(403).json({ error: 'Only super admins can change staff category' });
            updateFields.staffCategory = staffCategory; changes.push({ field: 'staffCategory', oldValue: oldUser.staffCategory, newValue: staffCategory });
        }
        if (citizenId !== undefined && citizenId !== oldUser.citizenId) { updateFields.citizenId = citizenId; changes.push({ field: 'citizenId', oldValue: oldUser.citizenId, newValue: citizenId }); }
        if (characterName !== undefined && characterName !== oldUser.characterName) { updateFields.characterName = characterName; changes.push({ field: 'characterName', oldValue: oldUser.characterName, newValue: characterName }); }
        if (typeof warningPoints === 'number' && warningPoints !== oldUser.warningPoints) { updateFields.warningPoints = warningPoints; changes.push({ field: 'warningPoints', oldValue: oldUser.warningPoints, newValue: warningPoints }); }
        if (typeof strikePoints === 'number' && strikePoints !== oldUser.strikePoints) { updateFields.strikePoints = strikePoints; changes.push({ field: 'strikePoints', oldValue: oldUser.strikePoints, newValue: strikePoints }); }
        if (Object.keys(updateFields).length === 0) return res.json({ user: oldUser.toPublicJSON() });
        const user = await ScUser.findByIdAndUpdate(req.params.id, updateFields, { new: true }).populate('roles');
        // Log event
        const adminDiscordId = req.user?.id || req.user?.discordId;
        const adminUser = adminDiscordId ? await ScUser.findOne({ ...gf(req), discordId: adminDiscordId }) : null;
        let action = 'user_updated';
        if (changes.some(c => c.field === 'status' && c.newValue === 'approved')) action = 'user_approved';
        else if (changes.some(c => c.field === 'status' && c.newValue === 'rejected')) action = 'user_rejected';
        else if (changes.some(c => c.field === 'status')) action = 'status_changed';
        try { await ScEventLog.create({ ...gf(req), action, targetType: 'user', targetId: user._id, targetName: user.username, targetDiscordId: user.discordId || oldUser.discordId, performedBy: adminUser?._id || '', performedByName: adminUser?.username || 'System', performedByDiscordId: adminDiscordId || '', changes, description: `User ${user.username} was updated`, ipAddress: req.ip }); } catch (e) { console.error('[showcase-api] Event log create failed:', e); }
        res.json({ user: user.toPublicJSON() });
    } catch (error) {
        console.error('[showcase-api] PUT /admin/users/:id error:', error);
        res.status(500).json({ error: 'Failed to update user' });
    }
});

// Delete user
router.delete('/admin/users/:id', requireGuildAdmin, requirePerm('canDeleteUsers'), async (req, res) => {
    try {
        const user = await ScUser.findById(req.params.id);
        if (!user || user.guildId !== req.guildId) return res.status(404).json({ error: 'User not found' });
        const adminDiscordId = req.user?.id || req.user?.discordId;
        const adminUser = adminDiscordId ? await ScUser.findOne({ ...gf(req), discordId: adminDiscordId }) : null;
        await ScUser.findByIdAndDelete(req.params.id);
        try { await ScEventLog.create({ ...gf(req), action: 'user_deleted', targetType: 'user', targetId: user._id, targetName: user.username, targetDiscordId: user.discordId, performedBy: adminUser?._id || '', performedByName: adminUser?.username || 'System', performedByDiscordId: adminDiscordId || '', changes: [], description: `User ${user.username} was deleted`, ipAddress: req.ip }); } catch (e) { console.error('[showcase-api] Event log create failed:', e); }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete user' });
    }
});

// Adjust duty
router.post('/admin/users/:id/adjust-duty', requireGuildAdmin, requirePerm('canAccessAdminUsers'), async (req, res) => {
    try {
        const user = await ScUser.findById(req.params.id).populate('roles');
        if (!user || user.guildId !== req.guildId) return res.status(404).json({ error: 'User not found' });
        const { hours, period, customStart, customEnd } = req.body;
        const { startDate, endDate } = getDateRangeFromPeriod(period, customStart, customEnd);
        if (!startDate || !endDate) return res.status(400).json({ error: 'Invalid time period' });
        const periodStats = ScDutySession.sumByUser(req.guildId, user._id, startDate, endDate);
        const currentPeriodHours = periodStats.totalHours || 0;
        const difference = hours - currentPeriodHours;
        if (difference === 0) return res.json({ message: 'No adjustment needed', user: user.toPublicJSON() });
        let hourlyRate = 0;
        if (user.roles?.length) user.roles.forEach(role => { if (role.hourlyRate > hourlyRate) hourlyRate = role.hourlyRate; });
        const earningsAdjustment = difference * hourlyRate;
        const sessionTime = new Date(Math.min(endDate.getTime(), Date.now()));
        await ScDutySession.create({ guildId: req.guildId, userId: user._id, discordId: user.discordId, startTime: new Date(sessionTime.getTime() - (Math.abs(difference) * 3600000)), endTime: sessionTime, hours: difference, earnings: earningsAdjustment, hourlyRate, status: 'completed' });
        user.dutyHours = (user.dutyHours || 0) + difference;
        user.earnings = (user.earnings || 0) + earningsAdjustment;
        await user.save();
        res.json({ success: true, adjustedHours: difference, adjustedEarnings: earningsAdjustment, user: user.toPublicJSON() });
    } catch (error) {
        res.status(500).json({ error: 'Failed to adjust duty time' });
    }
});

// Assign roles
router.post('/admin/users/:id/roles', requireGuildAdmin, requirePerm('canAccessAdminUsers'), async (req, res) => {
    try {
        let user = await ScUser.findById(req.params.id);
        if (!user || user.guildId !== req.guildId) { user = await ScUser.findOne({ ...gf(req), discordId: req.params.id }); }
        if (!user) return res.status(404).json({ error: 'User not found' });
        const { roleId, roles } = req.body;
        if (roles && Array.isArray(roles)) {
            user.roles = roles.filter(r => r && r !== 'undefined' && r !== 'null');
            await user.save();
            await user.populate('roles');
            return res.json({ user: user.toPublicJSON ? user.toPublicJSON() : user });
        }
        if (roleId) { if (!user.roles.includes(roleId)) { user.roles.push(roleId); await user.save(); } }
        await user.populate('roles');
        res.json({ user: user.toPublicJSON ? user.toPublicJSON() : user });
    } catch (error) {
        res.status(500).json({ error: 'Failed to assign role' });
    }
});

// Remove role
router.delete('/admin/users/:id/roles/:roleId', requireGuildAdmin, requirePerm('canAccessAdminUsers'), async (req, res) => {
    try {
        const user = await ScUser.findById(req.params.id);
        if (!user || user.guildId !== req.guildId) return res.status(404).json({ error: 'User not found' });
        user.roles = user.roles.filter(r => r.toString() !== req.params.roleId);
        await user.save();
        await user.populate('roles');
        res.json({ user: user.toPublicJSON() });
    } catch (error) {
        res.status(500).json({ error: 'Failed to remove role' });
    }
});

// ===== Admin Roles =====
router.get('/admin/roles', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const roles = await ScRole.find(gf(req)).sort('order').lean();
        const roleCounts = ScUser.roleCounts(req.guildId);
        const countMap = new Map(roleCounts.map(r => [r._id, r.count]));
        const formattedRoles = roles.map(role => ({ id: role._id, name: role.name, color: role.color, icon: role.icon, description: role.description, permissions: role.permissions, hourlyRate: role.hourlyRate, isDefault: role.isDefault, order: role.order, clothing: role.clothing || { maleImage: '', femaleImage: '', maleCode: '', femaleCode: '' }, userCount: countMap.get(role._id.toString()) || 0 }));
        res.json({ roles: formattedRoles });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch roles' });
    }
});

router.post('/admin/roles', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { name, color, icon, description, permissions, hourlyRate, isDefault } = req.body;
        if (!name) return res.status(400).json({ error: 'Role name is required' });
        const existing = await ScRole.findOne({ ...gf(req), name });
        if (existing) return res.status(400).json({ error: 'Role with this name already exists' });
        const maxOrder = await ScRole.findOne(gf(req)).sort('-order').select('order');
        const role = await ScRole.create({ ...gf(req), name, color: color || '#d6cfc2', icon, description, permissions: permissions || {}, hourlyRate: hourlyRate || 0, isDefault: isDefault || false, order: (maxOrder?.order || 0) + 1 });
        res.status(201).json({ role: role.toPublicJSON() });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create role' });
    }
});

router.put('/admin/roles/:id', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { name, color, icon, description, permissions, hourlyRate, isDefault, order } = req.body;
        const updateFields = {};
        if (name) updateFields.name = name;
        if (color) updateFields.color = color;
        if (icon !== undefined) updateFields.icon = icon;
        if (description !== undefined) updateFields.description = description;
        if (permissions) updateFields.permissions = permissions;
        if (typeof hourlyRate === 'number') updateFields.hourlyRate = hourlyRate;
        if (typeof isDefault === 'boolean') updateFields.isDefault = isDefault;
        if (typeof order === 'number') updateFields.order = order;
        const role = await ScRole.findOneAndUpdate({ _id: req.params.id, ...gf(req) }, updateFields, { new: true });
        if (!role) return res.status(404).json({ error: 'Role not found' });
        res.json({ role: role.toPublicJSON() });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update role' });
    }
});

router.put('/admin/roles/:id/clothing', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { maleImage, femaleImage, maleCode, femaleCode } = req.body;
        const role = await ScRole.findOneAndUpdate({ _id: req.params.id, ...gf(req) }, { 'clothing.maleImage': maleImage || '', 'clothing.femaleImage': femaleImage || '', 'clothing.maleCode': maleCode || '', 'clothing.femaleCode': femaleCode || '' }, { new: true });
        if (!role) return res.status(404).json({ error: 'Role not found' });
        res.json({ role: role.toPublicJSON() });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update role clothing' });
    }
});

router.delete('/admin/roles/:id', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        ScUser.removeRoleFromAll(req.guildId, req.params.id);
        const role = await ScRole.findOneAndDelete({ _id: req.params.id, ...gf(req) });
        if (!role) return res.status(404).json({ error: 'Role not found' });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete role' });
    }
});

// ===== Admin Applications =====
router.get('/admin/applications', requireGuildAdmin, requirePerm('canAccessApplications'), async (req, res) => {
    try {
        const { status = 'all', page = 1, limit = 50, templateId } = req.query;
        const filter = { ...gf(req) };
        if (status && status !== 'all') filter.status = status;
        if (templateId) filter.templateId = templateId;
        const total = await ScApplication.countDocuments(filter);
        const applications = await ScApplication.find(filter).populate('reviewedBy', 'username discordId').populate('templateId', 'name').sort('-createdAt').skip((page - 1) * limit).limit(parseInt(limit)).lean();
        const formattedApps = applications.map(app => ({ id: app._id, discordId: app.discordId, username: app.username, avatar: app.avatar ? `https://cdn.discordapp.com/avatars/${app.discordId}/${app.avatar}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png', answers: app.answers, status: app.status, notes: app.notes, templateId: app.templateId?._id || app.templateId, templateName: app.templateId?.name || 'General', createdAt: app.createdAt, reviewedAt: app.reviewedAt, reviewedBy: app.reviewedBy?.username || null }));
        res.json({ applications: formattedApps, pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) } });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch applications' });
    }
});

router.put('/admin/applications/:id', requireGuildAdmin, requirePerm('canReviewApplications'), async (req, res) => {
    try {
        const { status, notes } = req.body;
        if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
        const dbUser = req.scDbUser;
        const application = await ScApplication.findOneAndUpdate({ _id: req.params.id, ...gf(req) }, { status, notes, reviewedBy: dbUser?._id, reviewedAt: new Date() }, { new: true });
        if (!application) return res.status(404).json({ error: 'Application not found' });
        if (status === 'approved') {
            const user = await ScUser.findOne({ ...gf(req), discordId: application.discordId });
            if (user) {
                user.status = 'approved';
                user.approvedAt = new Date();
                if (application.templateId) { const template = await ScApplicationTemplate.findById(application.templateId); if (template?.autoAssignRoleId) { const roleId = template.autoAssignRoleId.toString(); if (!user.roles.some(r => r.toString() === roleId)) user.roles.push(roleId); } }
                await user.save();
            }
        }
        let webhookOverrideUrl = '';
        if (application.templateId) { const tmpl = await ScApplicationTemplate.findById(application.templateId); if (tmpl) webhookOverrideUrl = status === 'approved' ? (tmpl.webhookApproved || '') : (tmpl.webhookRejected || ''); }
        sendApplicationWebhook(req.guildId, { status, username: application.username, discordId: application.discordId, avatar: application.avatar, answers: application.answers, reviewedBy: dbUser?.username || 'Admin', notes, webhookOverrideUrl });
        let tmplName = '';
        if (application.templateId) { const t = await ScApplicationTemplate.findById(application.templateId).select('name').lean(); tmplName = t?.name || ''; }
        sendTemplateDM(req.guildId, application.discordId, `dm_application_${status}`, { username: application.username, status, reviewedBy: dbUser?.globalName || dbUser?.username || 'Admin', note: notes || '', templateName: tmplName, date: new Date().toLocaleDateString() }).catch(() => {});
        res.json({ application });
    } catch (error) {
        res.status(500).json({ error: 'Failed to review application' });
    }
});

// ===== Admin Application Templates =====
router.get('/admin/app-templates', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const templates = await ScApplicationTemplate.find(gf(req)).populate('autoAssignRoleId', 'name color icon').sort('order').lean();
        res.json({ templates });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch templates' });
    }
});

router.post('/admin/app-templates', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { name, questions, isOpen, autoAssignRoleId, webhookPending, webhookApproved, webhookRejected } = req.body;
        if (!name) return res.status(400).json({ error: 'Template name is required' });
        const maxOrder = await ScApplicationTemplate.findOne(gf(req)).sort('-order').select('order');
        const template = await ScApplicationTemplate.create({ ...gf(req), name, questions: questions || [], isOpen: isOpen || false, autoAssignRoleId: autoAssignRoleId || null, webhookPending: webhookPending || '', webhookApproved: webhookApproved || '', webhookRejected: webhookRejected || '', order: (maxOrder?.order || 0) + 1, createdBy: req.user?.id || req.user?.discordId });
        res.status(201).json({ template });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create template' });
    }
});

router.put('/admin/app-templates/:id', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { name, questions, isOpen, autoAssignRoleId, webhookPending, webhookApproved, webhookRejected } = req.body;
        const updateFields = {};
        if (name !== undefined) updateFields.name = name;
        if (questions !== undefined) updateFields.questions = questions;
        if (typeof isOpen === 'boolean') updateFields.isOpen = isOpen;
        if (autoAssignRoleId !== undefined) updateFields.autoAssignRoleId = autoAssignRoleId || null;
        if (webhookPending !== undefined) updateFields.webhookPending = webhookPending || '';
        if (webhookApproved !== undefined) updateFields.webhookApproved = webhookApproved || '';
        if (webhookRejected !== undefined) updateFields.webhookRejected = webhookRejected || '';
        const template = await ScApplicationTemplate.findOneAndUpdate({ _id: req.params.id, ...gf(req) }, updateFields, { new: true }).populate('autoAssignRoleId', 'name color icon');
        if (!template) return res.status(404).json({ error: 'Template not found' });
        res.json({ template });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update template' });
    }
});

router.delete('/admin/app-templates/:id', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const template = await ScApplicationTemplate.findOneAndDelete({ _id: req.params.id, ...gf(req) });
        if (!template) return res.status(404).json({ error: 'Template not found' });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete template' });
    }
});

// ===== Admin Settings =====
router.get('/admin/settings', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const settings = await ScSystemSettings.find(gf(req)).lean();
        const settingsMap = {};
        settings.forEach(s => { settingsMap[s.key] = s.value; });
        res.json({ settings: settingsMap });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
});

router.put('/admin/settings/:key', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { key } = req.params;
        const { value } = req.body;
        await ScSystemSettings.setForGuild(req.guildId, key, value);
        res.json({ success: true, key, value });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update setting' });
    }
});

// ===== Admin Stats =====
router.get('/admin/stats', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const totalUsers = await ScUser.countDocuments(gf(req));
        const approvedUsers = await ScUser.countDocuments({ ...gf(req), status: 'approved' });
        const pendingApplications = await ScApplication.countDocuments({ ...gf(req), status: 'pending' });
        const totalRoles = await ScRole.countDocuments(gf(req));
        const usersOnDuty = await ScUser.countDocuments({ ...gf(req), isOnDuty: true });
        const totalEarningsVal = ScUser.sumField(req.guildId, 'earnings');
        const totalDutyHoursVal = ScUser.sumField(req.guildId, 'dutyHours');
        res.json({ totalUsers, approvedUsers, pendingApplications, totalRoles, usersOnDuty, totalEarnings: totalEarningsVal, totalDutyHours: totalDutyHoursVal });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// ===== Admin Event Logs =====
router.get('/admin/event-logs', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const filter = { ...gf(req) };
        if (req.query.action) filter.action = req.query.action;
        if (req.query.search) { const s = req.query.search; filter.$or = [{ targetName: { $regex: s } }, { targetDiscordId: { $regex: s } }, { performedByName: { $regex: s } }, { description: { $regex: s } }]; }
        if (req.query.startDate || req.query.endDate) { filter.createdAt = {}; if (req.query.startDate) { const d = new Date(req.query.startDate); if (!isNaN(d)) filter.createdAt.$gte = d; } if (req.query.endDate) { const d = new Date(req.query.endDate); if (!isNaN(d)) filter.createdAt.$lte = d; } if (!Object.keys(filter.createdAt).length) delete filter.createdAt; }
        const [logs, total] = await Promise.all([ScEventLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), ScEventLog.countDocuments(filter)]);
        res.json({ logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (error) {
        console.error('[showcase-api] GET /admin/event-logs error:', error);
        res.status(500).json({ error: 'Failed to fetch event logs' });
    }
});

router.get('/admin/event-logs/:id', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const log = await ScEventLog.findOne({ _id: req.params.id, ...gf(req) }).lean();
        if (!log) return res.status(404).json({ error: 'Event log not found' });
        res.json(log);
    } catch (error) {
        console.error('[showcase-api] GET /admin/event-logs/:id error:', error);
        res.status(500).json({ error: 'Failed to fetch event log' });
    }
});

// ===== Admin Showcase =====
router.get('/admin/showcase', requireGuildAdmin, async (req, res) => {
    try { const showcase = await ScShowcase.find(gf(req)).sort({ order: 1 }); res.json({ showcase }); } catch (error) { res.status(500).json({ error: 'Failed to fetch showcase' }); }
});

router.post('/admin/showcase', requireGuildAdmin, async (req, res) => {
    try {
        const { title, description, imageUrl, order } = req.body;
        if (!title || !imageUrl) return res.status(400).json({ error: 'Title and image URL required' });
        const count = await ScShowcase.countDocuments(gf(req));
        if (count >= 20) return res.status(400).json({ error: 'Maximum 20 showcase items' });
        const showcase = await ScShowcase.create({ ...gf(req), title, description: description || '', imageUrl, order: order || (count + 1), createdBy: req.user?.id || req.user?.discordId });
        res.status(201).json({ success: true, showcase });
    } catch (error) { res.status(500).json({ error: 'Failed to create showcase' }); }
});

router.put('/admin/showcase/:id', requireGuildAdmin, async (req, res) => {
    try {
        const showcase = await ScShowcase.findOne({ _id: req.params.id, ...gf(req) });
        if (!showcase) return res.status(404).json({ error: 'Showcase item not found' });
        const { title, description, imageUrl, order, active } = req.body;
        if (title !== undefined) showcase.title = title;
        if (description !== undefined) showcase.description = description;
        if (imageUrl !== undefined) showcase.imageUrl = imageUrl;
        if (order !== undefined) showcase.order = order;
        if (active !== undefined) showcase.active = active;
        await showcase.save();
        res.json({ success: true, showcase });
    } catch (error) { res.status(500).json({ error: 'Failed to update showcase' }); }
});

router.delete('/admin/showcase/:id', requireGuildAdmin, async (req, res) => {
    try {
        const showcase = await ScShowcase.findOneAndDelete({ _id: req.params.id, ...gf(req) });
        if (!showcase) return res.status(404).json({ error: 'Showcase item not found' });
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Failed to delete showcase' }); }
});

// ===== Admin Vacations =====
router.get('/admin/vacations', requireGuildAdmin, async (req, res) => {
    try {
        const { status, search } = req.query;
        const filter = { ...gf(req) };
        if (status) filter.status = status;
        if (search) filter.$or = [{ username: { $regex: search, $options: 'i' } }, { discordId: { $regex: search, $options: 'i' } }];
        const requests = await ScVacationRequest.find(filter).sort({ createdAt: -1 }).lean();
        res.json({ requests });
    } catch (error) { res.status(500).json({ error: 'Failed to fetch vacations' }); }
});

router.put('/admin/vacations/:id/review', requireGuildAdmin, async (req, res) => {
    try {
        const dbUser = req.scDbUser;
        if (!hasPermission(dbUser, req.scIsSuperAdmin, 'canManageVacations', req.scIsGuildOwner)) return res.status(403).json({ error: 'No permission' });
        const { status, reviewNote } = req.body;
        if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
        const vacation = await ScVacationRequest.findOne({ _id: req.params.id, ...gf(req) });
        if (!vacation) return res.status(404).json({ error: 'Not found' });
        if (vacation.status !== 'pending') return res.status(400).json({ error: 'Already reviewed' });
        vacation.status = status;
        vacation.reviewedBy = dbUser?._id;
        vacation.reviewedByName = dbUser?.globalName || dbUser?.username || 'Admin';
        vacation.reviewNote = reviewNote || '';
        vacation.reviewedAt = new Date();
        await vacation.save();
        const user = await ScUser.findById(vacation.userId).select('avatar discordId').lean();
        sendVacationWebhook(req.guildId, { status, username: vacation.username, discordId: vacation.discordId, avatar: user?.avatar, type: vacation.type, startDate: vacation.startDate?.toLocaleDateString(), endDate: vacation.endDate?.toLocaleDateString(), reason: vacation.reason, reviewedBy: vacation.reviewedByName, reviewNote }).catch(() => {});
        sendTemplateDM(req.guildId, vacation.discordId, `dm_vacation_${status}`, { username: vacation.username, status, reviewedBy: vacation.reviewedByName, note: reviewNote || '', startDate: vacation.startDate?.toLocaleDateString() || '', endDate: vacation.endDate?.toLocaleDateString() || '', reason: vacation.reason || '', type: vacation.type || 'vacation', date: new Date().toLocaleDateString() }).catch(() => {});
        res.json({ success: true, request: vacation });
    } catch (error) { res.status(500).json({ error: 'Failed to review vacation' }); }
});

router.delete('/admin/vacations/:id', requireGuildAdmin, async (req, res) => {
    try {
        const dbUser = req.scDbUser;
        if (!hasPermission(dbUser, req.scIsSuperAdmin, 'canManageVacations', req.scIsGuildOwner)) return res.status(403).json({ error: 'No permission' });
        const vacation = await ScVacationRequest.findOneAndDelete({ _id: req.params.id, ...gf(req) });
        if (!vacation) return res.status(404).json({ error: 'Not found' });
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Failed to delete vacation' }); }
});

// ===== Admin Resignations =====
router.get('/admin/resignations', requireGuildAdmin, async (req, res) => {
    try {
        const { status, search } = req.query;
        const filter = { ...gf(req) };
        if (status) filter.status = status;
        if (search) filter.$or = [{ username: { $regex: search, $options: 'i' } }, { discordId: { $regex: search, $options: 'i' } }];
        const requests = await ScResignationRequest.find(filter).sort({ createdAt: -1 }).lean();
        res.json({ requests });
    } catch (error) { res.status(500).json({ error: 'Failed to fetch resignations' }); }
});

router.put('/admin/resignations/:id/review', requireGuildAdmin, async (req, res) => {
    try {
        const dbUser = req.scDbUser;
        if (!hasPermission(dbUser, req.scIsSuperAdmin, 'canManageResignations', req.scIsGuildOwner)) return res.status(403).json({ error: 'No permission' });
        const { status, reviewNote } = req.body;
        if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
        const resignation = await ScResignationRequest.findOne({ _id: req.params.id, ...gf(req) });
        if (!resignation) return res.status(404).json({ error: 'Not found' });
        if (resignation.status !== 'pending') return res.status(400).json({ error: 'Already reviewed' });
        resignation.status = status;
        resignation.reviewedBy = dbUser?._id;
        resignation.reviewedByName = dbUser?.globalName || dbUser?.username || 'Admin';
        resignation.reviewNote = reviewNote || '';
        resignation.reviewedAt = new Date();
        await resignation.save();
        sendResignationWebhook(req.guildId, { status, username: resignation.username, discordId: resignation.discordId, avatar: (await ScUser.findById(resignation.userId).select('avatar').lean())?.avatar, reason: resignation.reason, reviewedBy: resignation.reviewedByName, reviewNote }).catch(() => {});
        sendTemplateDM(req.guildId, resignation.discordId, `dm_resignation_${status}`, { username: resignation.username, status, reviewedBy: resignation.reviewedByName, note: reviewNote || '', resignReason: resignation.reason || '', reason: resignation.reason || '', date: new Date().toLocaleDateString() }).catch(() => {});
        res.json({ success: true, request: resignation });
    } catch (error) { res.status(500).json({ error: 'Failed to review resignation' }); }
});

router.delete('/admin/resignations/:id', requireGuildAdmin, async (req, res) => {
    try {
        const dbUser = req.scDbUser;
        if (!hasPermission(dbUser, req.scIsSuperAdmin, 'canManageResignations', req.scIsGuildOwner)) return res.status(403).json({ error: 'No permission' });
        const resignation = await ScResignationRequest.findOneAndDelete({ _id: req.params.id, ...gf(req) });
        if (!resignation) return res.status(404).json({ error: 'Not found' });
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Failed to delete resignation' }); }
});

// ===== Admin DM Templates =====
router.get('/admin/dm-templates', requireGuildAdmin, async (req, res) => {
    try {
        if (!req.scIsSuperAdmin && !req.scIsGuildOwner) return res.status(403).json({ error: 'Super admin only' });
        const defaults = getDefaultTemplates();
        const templateKeys = getAllTemplateKeys();
        const templates = {};
        for (const key of templateKeys) {
            const stored = await ScSystemSettings.getForGuild(req.guildId, key, null);
            if (stored && typeof stored === 'object') {
                templates[key] = { enabled: stored.enabled ?? defaults[key]?.enabled ?? false, content: stored.content ?? defaults[key]?.content ?? '', embed: { enabled: stored.embed?.enabled ?? defaults[key]?.embed?.enabled ?? false, title: stored.embed?.title ?? defaults[key]?.embed?.title ?? '', description: stored.embed?.description ?? defaults[key]?.embed?.description ?? '', color: stored.embed?.color ?? defaults[key]?.embed?.color ?? '#0099FF', thumbnail: stored.embed?.thumbnail ?? '', image: stored.embed?.image ?? '', footer: { text: stored.embed?.footer?.text ?? '', iconUrl: stored.embed?.footer?.iconUrl ?? '' }, fields: Array.isArray(stored.embed?.fields) ? stored.embed.fields : (defaults[key]?.embed?.fields || []) } };
            } else {
                templates[key] = defaults[key];
            }
        }
        res.json({ templates, aliases: TEMPLATE_ALIASES });
    } catch (error) { res.status(500).json({ error: 'Failed to fetch DM templates' }); }
});

router.put('/admin/dm-templates/:key', requireGuildAdmin, async (req, res) => {
    try {
        if (!req.scIsSuperAdmin && !req.scIsGuildOwner) return res.status(403).json({ error: 'Super admin only' });
        const { key } = req.params;
        const allKeys = getAllTemplateKeys();
        if (!allKeys.includes(key)) return res.status(400).json({ error: 'Invalid template key' });
        const { enabled, content, embed } = req.body;
        const templateValue = { enabled: !!enabled, content: content || '', embed: { enabled: !!embed?.enabled, title: embed?.title || '', description: embed?.description || '', color: embed?.color || '#0099FF', thumbnail: embed?.thumbnail || '', image: embed?.image || '', footer: { text: embed?.footer?.text || '', iconUrl: embed?.footer?.iconUrl || '' }, fields: Array.isArray(embed?.fields) ? embed.fields.map(f => ({ name: f.name || '', value: f.value || '', inline: !!f.inline })) : [] } };
        await ScSystemSettings.setForGuild(req.guildId, key, templateValue);
        res.json({ success: true, template: templateValue });
    } catch (error) { res.status(500).json({ error: 'Failed to update DM template' }); }
});

// ===== Admin Departments =====
router.get('/admin/departments', requireGuildAdmin, async (req, res) => {
    try { const departments = await ScDepartment.find(gf(req)).populate('roles').sort('order').lean(); res.json({ departments }); } catch (error) { res.status(500).json({ error: 'Failed to fetch departments' }); }
});

router.get('/admin/departments/:id', requireGuildAdmin, async (req, res) => {
    try {
        const dept = await ScDepartment.findOne({ _id: req.params.id, ...gf(req) }).populate('roles');
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        res.json({ department: dept });
    } catch (error) { res.status(500).json({ error: 'Failed to fetch department' }); }
});

router.post('/admin/departments', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { name, description, icon, color, roles, pointFields, order, showPointsOnProfile } = req.body;
        if (!name) return res.status(400).json({ error: 'Department name required' });
        if (pointFields && pointFields.length > 5) return res.status(400).json({ error: 'Maximum 5 point fields' });
        const existing = await ScDepartment.findOne({ ...gf(req), name });
        if (existing) return res.status(400).json({ error: 'Department with this name already exists' });
        const maxOrder = await ScDepartment.findOne(gf(req)).sort('-order').select('order');
        const dept = await ScDepartment.create({ ...gf(req), name, description: description || '', icon: icon || '📋', color: color || '#39FF14', roles: roles || [], pointFields: (pointFields || []).map(pf => ({ name: pf.name, key: pf.key || pf.name.toLowerCase().replace(/\s+/g, '_') })), showPointsOnProfile: showPointsOnProfile !== false, order: order || (maxOrder?.order || 0) + 1, createdBy: req.user?.id || req.user?.discordId });
        await dept.populate('roles');
        res.status(201).json({ department: dept });
    } catch (error) { res.status(500).json({ error: 'Failed to create department' }); }
});

router.put('/admin/departments/:id', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const oldDept = await ScDepartment.findOne({ _id: req.params.id, ...gf(req) }).populate('roles');
        if (!oldDept) return res.status(404).json({ error: 'Department not found' });
        const { name, description, icon, color, roles, pointFields, order, active, showPointsOnProfile } = req.body;
        if (pointFields && pointFields.length > 5) return res.status(400).json({ error: 'Maximum 5 point fields' });
        const updateFields = {};
        const changes = [];
        if (name && name !== oldDept.name) { updateFields.name = name; changes.push({ field: 'name', oldValue: oldDept.name, newValue: name }); }
        if (description !== undefined && description !== oldDept.description) { updateFields.description = description; changes.push({ field: 'description', oldValue: oldDept.description, newValue: description }); }
        if (icon && icon !== oldDept.icon) { updateFields.icon = icon; changes.push({ field: 'icon', oldValue: oldDept.icon, newValue: icon }); }
        if (color && color !== oldDept.color) { updateFields.color = color; changes.push({ field: 'color', oldValue: oldDept.color, newValue: color }); }
        if (roles) { updateFields.roles = roles; changes.push({ field: 'roles', oldValue: (oldDept.roles || []).map(r => r._id || r), newValue: roles }); }
        if (pointFields) { updateFields.pointFields = pointFields.map(pf => ({ name: pf.name, key: pf.key || pf.name.toLowerCase().replace(/\s+/g, '_') })); changes.push({ field: 'pointFields', oldValue: oldDept.pointFields, newValue: updateFields.pointFields }); }
        if (typeof order === 'number' && order !== oldDept.order) { updateFields.order = order; changes.push({ field: 'order', oldValue: oldDept.order, newValue: order }); }
        if (typeof active === 'boolean' && active !== oldDept.active) { updateFields.active = active; changes.push({ field: 'active', oldValue: oldDept.active, newValue: active }); }
        if (typeof showPointsOnProfile === 'boolean' && showPointsOnProfile !== oldDept.showPointsOnProfile) { updateFields.showPointsOnProfile = showPointsOnProfile; changes.push({ field: 'showPointsOnProfile', oldValue: oldDept.showPointsOnProfile, newValue: showPointsOnProfile }); }
        const dept = await ScDepartment.findOneAndUpdate({ _id: req.params.id, ...gf(req) }, updateFields, { new: true }).populate('roles');
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        if (changes.length > 0) {
            try { await ScDepartmentLog.create({ guildId: req.guildId, departmentId: dept._id, action: 'department_updated', targetName: dept.name, performedBy: req.scDbUser?._id || '', performedByName: req.scDbUser?.username || 'System', performedByDiscordId: req.user?.id || '', changes, description: `Department "${dept.name}" was updated`, ipAddress: req.ip }); } catch (e) { console.error('[showcase-api] Dept log create failed:', e); }
        }
        res.json({ department: dept });
    } catch (error) { console.error('[showcase-api] PUT /admin/departments/:id error:', error); res.status(500).json({ error: 'Failed to update department' }); }
});

router.delete('/admin/departments/:id', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const dept = await ScDepartment.findOne({ _id: req.params.id, ...gf(req) });
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        await ScDepartmentPoints.deleteMany({ guildId: req.guildId, departmentId: req.params.id });
        await ScWeeklyManager.deleteMany({ guildId: req.guildId, departmentId: req.params.id });
        await ScDepartmentLog.deleteMany({ guildId: req.guildId, departmentId: req.params.id });
        await ScDepartment.findByIdAndDelete(req.params.id);
        try { await ScEventLog.create({ ...gf(req), action: 'department_deleted', targetType: 'department', targetId: dept._id, targetName: dept.name, performedBy: req.scDbUser?._id || '', performedByName: req.scDbUser?.username || 'System', performedByDiscordId: req.user?.id || '', changes: [], description: `Department "${dept.name}" was deleted`, ipAddress: req.ip }); } catch (e) { console.error('[showcase-api] Event log create failed:', e); }
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Failed to delete department' }); }
});

// Admin department members & points
router.get('/admin/departments/:id/members', requireGuildAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const week = parseInt(req.query.week) || getCurrentWeek(req.guildId);
        const dept = await ScDepartment.findOne({ _id: id, ...gf(req) }).populate('roles');
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        const members = await ScUser.find({ ...gf(req), status: 'approved' }).populate('roles').lean();
        const memberIds = members.map(m => m._id);
        const pointRecords = await ScDepartmentPoints.find({ guildId: req.guildId, departmentId: id, userId: { $in: memberIds }, year, month, week }).lean();
        const pointsMap = {};
        pointRecords.forEach(pr => { pointsMap[pr.userId.toString()] = pr.points instanceof Map ? Object.fromEntries(pr.points) : pr.points; });
        const deptRoleIds = dept.roles.map(r => r._id.toString());
        const formattedMembers = members.map(m => {
            const memberDeptRoles = (m.roles || []).filter(r => deptRoleIds.includes(r._id.toString()));
            const highestRole = memberDeptRoles.sort((a, b) => (a.order || 999) - (b.order || 999))[0];
            return { _id: m._id, discordId: m.discordId, username: m.username, globalName: m.globalName, avatar: avatarUrl(m), characterName: m.characterName || '', citizenId: m.citizenId || '', roles: m.roles, deptRole: highestRole || null, deptRoleOrder: highestRole?.order ?? 999, points: pointsMap[m._id.toString()] || {} };
        }).sort((a, b) => { if (!a.roles?.length && !b.roles?.length) return 0; if (!a.roles?.length) return 1; if (!b.roles?.length) return -1; return Math.min(...a.roles.map(r => r.order ?? 999)) - Math.min(...b.roles.map(r => r.order ?? 999)); });
        const weeks = getWeeksOfMonth(year, month, req.guildId);
        res.json({ members: formattedMembers, department: dept, weeks, currentWeek: { year, month, week } });
    } catch (error) { res.status(500).json({ error: 'Failed to fetch department members' }); }
});

router.put('/admin/departments/:id/points', requireGuildAdmin, async (req, res) => {
    try {
        const dept = await ScDepartment.findOne({ _id: req.params.id, ...gf(req) }).populate('roles');
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        const isFullAdmin = req.scIsSuperAdmin || req.scDbUser?.isAdmin;
        if (!isFullAdmin && !userHasDeptRole(req.scDbUser, dept)) return res.status(403).json({ error: 'No department role' });
        const { userId, year, month, week, points } = req.body;
        const targetUser = await ScUser.findById(userId);
        if (!targetUser) return res.status(404).json({ error: 'User not found' });
        const oldRecord = await ScDepartmentPoints.findOne({ guildId: req.guildId, departmentId: req.params.id, userId, year, month, week });
        const oldPoints = oldRecord?.points instanceof Object ? oldRecord.points : {};
        const record = await ScDepartmentPoints.findOneAndUpdate(
            { guildId: req.guildId, departmentId: req.params.id, userId, year, month, week },
            { guildId: req.guildId, departmentId: req.params.id, userId, discordId: targetUser.discordId, year, month, week, points, updatedBy: req.scDbUser?._id, updatedByName: req.scDbUser?.username || 'System' },
            { upsert: true, new: true }
        );
        // Log department changes
        const changes = [];
        const allKeys = new Set([...Object.keys(oldPoints), ...Object.keys(points || {})]);
        allKeys.forEach(key => { const oldVal = oldPoints[key] || 0; const newVal = (points || {})[key] || 0; if (oldVal !== newVal) { const fd = (dept.pointFields || []).find(pf => pf.key === key); changes.push({ field: fd?.name || key, oldValue: oldVal, newValue: newVal }); } });
        if (changes.length > 0) {
            try { await ScDepartmentLog.create({ guildId: req.guildId, departmentId: req.params.id, action: 'points_updated', targetId: targetUser._id, targetName: targetUser.username, targetDiscordId: targetUser.discordId, performedBy: req.scDbUser?._id || '', performedByName: req.scDbUser?.username || 'System', performedByDiscordId: req.user?.id || '', changes, description: `Points updated for ${targetUser.username} in Week ${week}`, ipAddress: req.ip }); } catch (e) { console.error('[showcase-api] Dept log create failed:', e); }
        }
        res.json({ success: true, record });
    } catch (error) { console.error('[showcase-api] PUT /admin/departments/:id/points error:', error); res.status(500).json({ error: 'Failed to update points' }); }
});

router.get('/admin/departments/:id/logs', requireGuildAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const filter = { guildId: req.guildId, departmentId: req.params.id };
        if (req.query.action) filter.action = req.query.action;
        if (req.query.search) { const s = req.query.search; filter.$or = [{ targetName: { $regex: s } }, { performedByName: { $regex: s } }, { description: { $regex: s } }]; }
        const [logs, total] = await Promise.all([ScDepartmentLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), ScDepartmentLog.countDocuments(filter)]);
        res.json({ logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (error) { console.error('[showcase-api] GET /admin/departments/:id/logs error:', error); res.status(500).json({ error: 'Failed to fetch department logs' }); }
});

// Admin analytics
router.get('/admin/departments/analytics/weekly-points', requireGuildAdmin, async (req, res) => {
    try {
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const week = parseInt(req.query.week) || getCurrentWeek(req.guildId);
        const departments = await ScDepartment.find({ ...gf(req), active: true, showPointsOnProfile: true }).populate('roles').sort('order').lean();
        const results = [];
        for (const dept of departments) {
            const pointRecords = await ScDepartmentPoints.find({ ...gf(req), departmentId: dept._id, year, month, week }).lean();
            const userTotals = {};
            pointRecords.forEach(pr => { const uid = pr.userId.toString(); const pts = pr.points instanceof Map ? Object.fromEntries(pr.points) : (pr.points || {}); userTotals[uid] = (userTotals[uid] || 0) + Object.values(pts).reduce((sum, v) => sum + (v || 0), 0); });
            const sorted = Object.entries(userTotals).sort((a, b) => b[1] - a[1]).slice(0, 3);
            const topUsers = [];
            for (const [uid, total] of sorted) { const user = await ScUser.findById(uid).select('username globalName avatar discordId').lean(); if (user) topUsers.push({ userId: uid, username: user.globalName || user.username, avatar: avatarUrl(user), discordId: user.discordId, totalPoints: total }); }
            results.push({ department: { id: dept._id, name: dept.name, icon: dept.icon, color: dept.color }, topUsers, week: { year, month, week } });
        }
        const weeks = getWeeksOfMonth(year, month, req.guildId);
        res.json({ results, weeks, currentWeek: { year, month, week } });
    } catch (error) { res.status(500).json({ error: 'Failed to fetch weekly points' }); }
});

router.get('/admin/departments/analytics/weekly-manager', requireGuildAdmin, async (req, res) => {
    try {
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const week = parseInt(req.query.week) || getCurrentWeek(req.guildId);
        const departments = await ScDepartment.find({ ...gf(req), active: true, showPointsOnProfile: true }).sort('order').lean();
        const results = [];
        for (const dept of departments) {
            const managers = await ScWeeklyManager.find({ ...gf(req), departmentId: dept._id, year, month, week }).sort('rank').lean();
            const enriched = [];
            for (const mgr of managers) { const user = await ScUser.findById(mgr.userId).select('username globalName avatar discordId').lean(); enriched.push({ ...mgr, username: user?.globalName || user?.username || mgr.username, avatar: avatarUrl(user) }); }
            results.push({ department: { id: dept._id, name: dept.name, icon: dept.icon, color: dept.color }, managers: enriched, week: { year, month, week } });
        }
        const weeks = getWeeksOfMonth(year, month, req.guildId);
        res.json({ results, weeks, currentWeek: { year, month, week } });
    } catch (error) { res.status(500).json({ error: 'Failed to fetch weekly manager' }); }
});

router.put('/admin/departments/analytics/weekly-manager', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { departmentId, year, month, week, entries } = req.body;
        if (!departmentId || !entries) return res.status(400).json({ error: 'departmentId and entries required' });
        const dept = await ScDepartment.findOne({ _id: departmentId, ...gf(req) });
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        await ScWeeklyManager.deleteMany({ guildId: req.guildId, departmentId, year, month, week });
        for (const entry of entries.slice(0, 3)) {
            const user = await ScUser.findById(entry.userId).select('username globalName avatar discordId');
            if (!user) continue;
            await ScWeeklyManager.create({ guildId: req.guildId, departmentId, year, month, week, userId: user._id, discordId: user.discordId, username: user.globalName || user.username, avatar: user.avatar, rank: entry.rank, updatedBy: req.scDbUser?._id, updatedByName: req.scDbUser?.username || 'System' });
        }
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Failed to set weekly manager' }); }
});

router.get('/admin/departments/analytics/admin-of-month', requireGuildAdmin, async (req, res) => {
    try {
        const now = new Date();
        const year = parseInt(req.query.year) || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);
        const eligibleDepts = await ScDepartment.find({ ...gf(req), active: true, showPointsOnProfile: true }).select('_id').lean();
        const eligibleDeptIds = eligibleDepts.map(d => d._id);
        const pointRecords = await ScDepartmentPoints.find({ guildId: req.guildId, year, month, departmentId: { $in: eligibleDeptIds } }).lean();
        const userTotals = {};
        pointRecords.forEach(pr => { const uid = pr.userId.toString(); const pts = pr.points instanceof Map ? Object.fromEntries(pr.points) : (pr.points || {}); userTotals[uid] = (userTotals[uid] || 0) + Object.values(pts).reduce((sum, v) => sum + (v || 0), 0); });
        const sorted = Object.entries(userTotals).sort((a, b) => b[1] - a[1]).slice(0, 10);
        const leaderboard = [];
        for (let i = 0; i < sorted.length; i++) {
            const [uid, total] = sorted[i];
            const user = await ScUser.findById(uid).populate('roles').select('username globalName avatar discordId roles').lean();
            if (!user) continue;
            const deptBreakdown = {};
            pointRecords.filter(pr => pr.userId.toString() === uid).forEach(pr => { const did = pr.departmentId.toString(); const pts = pr.points instanceof Map ? Object.fromEntries(pr.points) : (pr.points || {}); deptBreakdown[did] = (deptBreakdown[did] || 0) + Object.values(pts).reduce((sum, v) => sum + (v || 0), 0); });
            leaderboard.push({ rank: i + 1, userId: uid, username: user.globalName || user.username, avatar: avatarUrl(user), discordId: user.discordId, roles: user.roles || [], totalPoints: total, departmentBreakdown: deptBreakdown });
        }
        const departments = await ScDepartment.find({ ...gf(req), active: true, showPointsOnProfile: true }).select('name icon color').lean();
        const deptMap = {};
        departments.forEach(d => { deptMap[d._id.toString()] = { name: d.name, icon: d.icon, color: d.color }; });
        res.json({ leaderboard, departments: deptMap, period: { year, month } });
    } catch (error) { res.status(500).json({ error: 'Failed to fetch admin of month' }); }
});

router.get('/admin/departments/analytics/weeks', requireGuildAdmin, (req, res) => {
    const now = new Date();
    const year = parseInt(req.query.year) || now.getFullYear();
    const month = parseInt(req.query.month) || (now.getMonth() + 1);
    res.json({ weeks: getWeeksOfMonth(year, month, req.guildId), currentWeek: getCurrentWeek(req.guildId), year, month });
});

// GET /admin/discord-roles — returns raw Discord guild roles for the access-role selector
router.get('/admin/discord-roles', requireGuildAdmin, async (req, res) => {
    try {
        const roles = await getGuildRoles(req.guildId);
        const sorted = roles
            .filter(r => r.id !== req.guildId) // exclude @everyone
            .sort((a, b) => (b.position || 0) - (a.position || 0))
            .map(r => ({ id: r.id, name: r.name, color: r.color }));
        res.json({ roles: sorted });
    } catch (err) {
        console.error('[showcase-api] discord-roles error:', err);
        res.status(500).json({ error: 'Failed to fetch Discord roles' });
    }
});

// GET /admin/week-config
router.get('/admin/week-config', requireGuildAdmin, requireFullAdmin2, (req, res) => {
    try {
        const all = getWeekConfigMonthly(req.guildId);
        res.json({ weekConfigMonthly: all, defaultConfig: DEFAULT_WEEK_CONFIG });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch week config' });
    }
});

// PUT /admin/week-config
router.put('/admin/week-config', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const { year, month, weekConfig } = req.body;
        if (!year || !month) return res.status(400).json({ error: 'year and month are required' });
        if (!Array.isArray(weekConfig)) return res.status(400).json({ error: 'weekConfig must be an array' });
        if (weekConfig.length > 0) {
            for (const w of weekConfig) {
                if (typeof w.startDay !== 'number' || typeof w.endDay !== 'number' ||
                    w.startDay < 1 || w.endDay > 31 || w.startDay > w.endDay) {
                    return res.status(400).json({ error: 'Each week must have valid startDay and endDay (1-31)' });
                }
            }
        }
        const key = `${year}-${String(month).padStart(2, '0')}`;
        const all = getWeekConfigMonthly(req.guildId);
        if (weekConfig.length === 0) {
            delete all[key];
        } else {
            all[key] = weekConfig;
        }
        await ScSystemSettings.setForGuild(req.guildId, 'weekConfigMonthly', all);
        res.json({ success: true, key, weekConfig: all[key] || [] });
    } catch (err) {
        console.error('[WeekConfig] Error saving:', err);
        res.status(500).json({ error: 'Failed to save week config' });
    }
});

// GET /analytics/week-config — authenticated users (for client-side week selectors)
router.get('/analytics/week-config', async (req, res) => {
    try {
        const dbUser = await loadScDbUser(req);
        if (!dbUser || dbUser.status !== 'approved') return res.status(403).json({ error: 'Not approved' });
        const all = getWeekConfigMonthly(req.guildId);
        res.json({ weekConfigMonthly: all, defaultConfig: DEFAULT_WEEK_CONFIG });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch week config' });
    }
});

// ============================
// CUSTOMIZE API ENDPOINTS
// ============================

// GET /customize — full customization data (owner/admin only)
router.get('/customize', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const g = req.guildId;
        const siteName = await ScSystemSettings.getForGuild(g, 'siteName', 'Showcase');
        const siteDescription = await ScSystemSettings.getForGuild(g, 'siteDescription', 'Guild Showcase');
        const primaryColor = await ScSystemSettings.getForGuild(g, 'primaryColor', '#a78bfa');
        const secondaryColor = await ScSystemSettings.getForGuild(g, 'secondaryColor', '#7c3aed');
        const accentColor = await ScSystemSettings.getForGuild(g, 'accentColor', '#6d28d9');
        const backgroundColor = await ScSystemSettings.getForGuild(g, 'backgroundColor', '');
        const navbarColor = await ScSystemSettings.getForGuild(g, 'navbarColor', '');
        const cardColor = await ScSystemSettings.getForGuild(g, 'cardColor', '');
        const textColor = await ScSystemSettings.getForGuild(g, 'textColor', '');
        const bannerImage = await ScSystemSettings.getForGuild(g, 'bannerImage', '');
        const logoImage = await ScSystemSettings.getForGuild(g, 'logoImage', '');
        const staffCategories = await ScSystemSettings.getForGuild(g, 'staffCategories', [
            { key: 'vice_owner_dev', label: 'Vice Owner & Dev' },
            { key: 'support', label: 'Support' },
            { key: 'partner', label: 'Partners' }
        ]);
        const titleSequence = await ScSystemSettings.getForGuild(g, 'titleSequence', []);
        const heroTexts = await ScSystemSettings.getForGuild(g, 'heroTexts', []);
        const accessMode = await ScSystemSettings.getForGuild(g, 'accessMode', 'all');
        const accessRoleIds = await ScSystemSettings.getForGuild(g, 'accessRoleIds', []);
        res.json({ siteName, siteDescription, primaryColor, secondaryColor, accentColor, backgroundColor, navbarColor, cardColor, textColor, bannerImage, logoImage, staffCategories, titleSequence, heroTexts, accessMode, accessRoleIds });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch customization' });
    }
});

// PUT /customize — save all customization (owner/admin only)
router.put('/customize', requireGuildAdmin, requireFullAdmin2, async (req, res) => {
    try {
        const g = req.guildId;
        const { siteName, siteDescription, primaryColor, secondaryColor, accentColor, backgroundColor, navbarColor, cardColor, textColor, bannerImage, logoImage, staffCategories, titleSequence, heroTexts, accessMode, accessRoleIds } = req.body;

        if (siteName !== undefined) {
            const name = String(siteName).trim().slice(0, 50);
            if (!name) return res.status(400).json({ error: 'Site name cannot be empty' });
            await ScSystemSettings.setForGuild(g, 'siteName', name);
        }
        if (siteDescription !== undefined) {
            await ScSystemSettings.setForGuild(g, 'siteDescription', String(siteDescription).trim().slice(0, 200));
        }
        if (primaryColor !== undefined) await ScSystemSettings.setForGuild(g, 'primaryColor', String(primaryColor).trim());
        if (secondaryColor !== undefined) await ScSystemSettings.setForGuild(g, 'secondaryColor', String(secondaryColor).trim());
        if (accentColor !== undefined) await ScSystemSettings.setForGuild(g, 'accentColor', String(accentColor).trim());
        if (backgroundColor !== undefined) await ScSystemSettings.setForGuild(g, 'backgroundColor', String(backgroundColor).trim());
        if (navbarColor !== undefined) await ScSystemSettings.setForGuild(g, 'navbarColor', String(navbarColor).trim());
        if (cardColor !== undefined) await ScSystemSettings.setForGuild(g, 'cardColor', String(cardColor).trim());
        if (textColor !== undefined) await ScSystemSettings.setForGuild(g, 'textColor', String(textColor).trim());
        if (bannerImage !== undefined) await ScSystemSettings.setForGuild(g, 'bannerImage', String(bannerImage).trim());
        if (logoImage !== undefined) await ScSystemSettings.setForGuild(g, 'logoImage', String(logoImage).trim());

        if (staffCategories !== undefined) {
            if (!Array.isArray(staffCategories)) return res.status(400).json({ error: 'staffCategories must be an array' });
            if (staffCategories.length > 5) return res.status(400).json({ error: 'Maximum 5 staff categories allowed' });
            const cleaned = staffCategories.map(c => ({
                key: String(c.key || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 30),
                label: String(c.label || '').trim().slice(0, 40)
            })).filter(c => c.key && c.label);
            await ScSystemSettings.setForGuild(g, 'staffCategories', cleaned);
        }

        // Save accessMode and accessRoleId first — before any other validation that may return early
        if (accessMode !== undefined) {
            const validModes = ['all', 'role', 'admin'];
            if (!validModes.includes(accessMode)) return res.status(400).json({ error: 'Invalid access mode' });
            await ScSystemSettings.setForGuild(g, 'accessMode', accessMode);
        }
        if (accessRoleIds !== undefined) {
            const ids = (Array.isArray(accessRoleIds) ? accessRoleIds : [accessRoleIds])
                .map(id => String(id).trim()).filter(Boolean);
            await ScSystemSettings.setForGuild(g, 'accessRoleIds', ids);
        }

        if (titleSequence !== undefined) {
            if (!Array.isArray(titleSequence)) return res.status(400).json({ error: 'titleSequence must be an array' });
            const cleanedSeq = titleSequence.slice(0, 3).map(s => String(s).trim().slice(0, 50)).filter(Boolean);
            await ScSystemSettings.setForGuild(g, 'titleSequence', cleanedSeq);
        }
        if (heroTexts !== undefined) {
            if (!Array.isArray(heroTexts)) return res.status(400).json({ error: 'heroTexts must be an array' });
            const cleanedHero = heroTexts.slice(0, 3).map(s => String(s).trim().slice(0, 50)).filter(Boolean);
            // Only update if non-empty — don't wipe existing hero texts
            if (cleanedHero.length > 0) {
                await ScSystemSettings.setForGuild(g, 'heroTexts', cleanedHero);
            }
        }

        res.json({ success: true });
    } catch (error) {
        console.error('[showcase-api] Customize save error:', error);
        res.status(500).json({ error: 'Failed to save customization' });
    }
});

// GET /customize/staff-categories — just the categories list (for dropdowns)
router.get('/customize/staff-categories', async (req, res) => {
    try {
        const cats = await ScSystemSettings.getForGuild(req.guildId, 'staffCategories', [
            { key: 'vice_owner_dev', label: 'Vice Owner & Dev' },
            { key: 'support', label: 'Support' },
            { key: 'partner', label: 'Partners' }
        ]);
        res.json({ categories: cats });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

// ============================
// RULES API ENDPOINTS
// ============================

// GET /rules — public (approved members)
router.get('/rules', async (req, res) => {
    try {
        const db = getDb(req.guildId);
        const groups = db.prepare('SELECT * FROM rule_groups WHERE isActive = 1 ORDER BY "order" ASC, createdAt ASC').all();
        for (const g of groups) {
            g._id = g.id;
            g.isActive = !!g.isActive;
            g.rules = db.prepare('SELECT * FROM rule_items WHERE groupId = ? ORDER BY "order" ASC, createdAt ASC').all(g.id);
            for (const item of g.rules) item._id = item.id;
        }
        res.json({ rules: groups });
    } catch (err) {
        console.error('[showcase-api] GET /rules error:', err);
        res.status(500).json({ error: 'Failed to fetch rules' });
    }
});

// GET /admin/rules — all groups including inactive (canManageRules)
router.get('/admin/rules', requireGuildAdmin, requirePerm('canManageRules'), async (req, res) => {
    try {
        const db = getDb(req.guildId);
        const groups = db.prepare('SELECT * FROM rule_groups ORDER BY "order" ASC, createdAt ASC').all();
        for (const g of groups) {
            g._id = g.id;
            g.isActive = !!g.isActive;
            g.rules = db.prepare('SELECT * FROM rule_items WHERE groupId = ? ORDER BY "order" ASC, createdAt ASC').all(g.id);
            for (const item of g.rules) item._id = item.id;
        }
        res.json({ rules: groups });
    } catch (err) {
        console.error('[showcase-api] GET /admin/rules error:', err);
        res.status(500).json({ error: 'Failed to fetch rules' });
    }
});

// POST /admin/rules — create a group
router.post('/admin/rules', requireGuildAdmin, requirePerm('canManageRules'), async (req, res) => {
    try {
        const { name, icon, color } = req.body;
        if (!name || typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'Name is required' });
        const db = getDb(req.guildId);
        const id = generateId();
        const now = new Date().toISOString();
        const createdBy = req.scDbUser?.discordId || req.user?.id || '';
        const createdByName = req.scDbUser?.username || req.user?.username || '';
        db.prepare(`INSERT INTO rule_groups (id, name, icon, color, "order", isActive, createdBy, createdByName, createdAt, updatedAt) VALUES (?, ?, ?, ?, 0, 1, ?, ?, ?, ?)`)
          .run(id, name.trim().slice(0, 120), (icon || '📋').slice(0, 10), (color || '#39ff14').slice(0, 20), createdBy, createdByName, now, now);
        const group = db.prepare('SELECT * FROM rule_groups WHERE id = ?').get(id);
        group._id = group.id;
        group.isActive = !!group.isActive;
        group.rules = [];
        res.json({ rule: group });
    } catch (err) {
        console.error('[showcase-api] POST /admin/rules error:', err);
        res.status(500).json({ error: 'Failed to create rule group' });
    }
});

// PUT /admin/rules/reorder
router.put('/admin/rules/reorder', requireGuildAdmin, requirePerm('canManageRules'), async (req, res) => {
    try {
        const { orderedIds } = req.body;
        if (!Array.isArray(orderedIds)) return res.status(400).json({ error: 'orderedIds must be an array' });
        const db = getDb(req.guildId);
        const stmt = db.prepare('UPDATE rule_groups SET "order" = ?, updatedAt = ? WHERE id = ?');
        const now = new Date().toISOString();
        const update = db.transaction(() => { orderedIds.forEach((id, idx) => stmt.run(idx, now, id)); });
        update();
        const groups = db.prepare('SELECT * FROM rule_groups ORDER BY "order" ASC, createdAt ASC').all();
        for (const g of groups) {
            g._id = g.id;
            g.isActive = !!g.isActive;
            g.rules = db.prepare('SELECT * FROM rule_items WHERE groupId = ? ORDER BY "order" ASC, createdAt ASC').all(g.id);
            for (const item of g.rules) item._id = item.id;
        }
        res.json({ rules: groups });
    } catch (err) {
        res.status(500).json({ error: 'Failed to reorder rules' });
    }
});

// PUT /admin/rules/:id — update a group
router.put('/admin/rules/:ruleGroupId', requireGuildAdmin, requirePerm('canManageRules'), async (req, res) => {
    try {
        const db = getDb(req.guildId);
        const group = db.prepare('SELECT * FROM rule_groups WHERE id = ?').get(req.params.ruleGroupId);
        if (!group) return res.status(404).json({ error: 'Rule group not found' });
        const { name, icon, color, order, isActive } = req.body;
        const now = new Date().toISOString();
        if (name !== undefined) group.name = name.trim().slice(0, 120);
        if (icon !== undefined) group.icon = String(icon).slice(0, 10);
        if (color !== undefined) group.color = String(color).slice(0, 20);
        if (order !== undefined) group.order = Number(order);
        if (isActive !== undefined) group.isActive = isActive ? 1 : 0;
        db.prepare('UPDATE rule_groups SET name=?, icon=?, color=?, "order"=?, isActive=?, updatedAt=? WHERE id=?')
          .run(group.name, group.icon, group.color, group.order, group.isActive, now, group.id);
        group._id = group.id;
        group.isActive = !!group.isActive;
        group.rules = db.prepare('SELECT * FROM rule_items WHERE groupId = ? ORDER BY "order" ASC').all(group.id);
        for (const item of group.rules) item._id = item.id;
        res.json({ rule: group });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update rule group' });
    }
});

// DELETE /admin/rules/:id
router.delete('/admin/rules/:ruleGroupId', requireGuildAdmin, requirePerm('canManageRules'), async (req, res) => {
    try {
        const db = getDb(req.guildId);
        db.prepare('DELETE FROM rule_groups WHERE id = ?').run(req.params.ruleGroupId);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete rule group' });
    }
});

// POST /admin/rules/:id/items
router.post('/admin/rules/:ruleGroupId/items', requireGuildAdmin, requirePerm('canManageRules'), async (req, res) => {
    try {
        const db = getDb(req.guildId);
        const group = db.prepare('SELECT * FROM rule_groups WHERE id = ?').get(req.params.ruleGroupId);
        if (!group) return res.status(404).json({ error: 'Rule group not found' });
        const { name, description } = req.body;
        if (!name || !name.trim()) return res.status(400).json({ error: 'Rule name is required' });
        const itemCount = db.prepare('SELECT COUNT(*) as c FROM rule_items WHERE groupId = ?').get(group.id).c;
        const id = generateId();
        const now = new Date().toISOString();
        db.prepare('INSERT INTO rule_items (id, groupId, name, description, "order", createdAt, updatedAt) VALUES (?,?,?,?,?,?,?)')
          .run(id, group.id, name.trim().slice(0, 200), (description || '').trim().slice(0, 2000), itemCount, now, now);
        group._id = group.id;
        group.isActive = !!group.isActive;
        group.rules = db.prepare('SELECT * FROM rule_items WHERE groupId = ? ORDER BY "order" ASC').all(group.id);
        for (const item of group.rules) item._id = item.id;
        res.json({ rule: group });
    } catch (err) {
        res.status(500).json({ error: 'Failed to add rule item' });
    }
});

// PUT /admin/rules/:id/items/:itemId
router.put('/admin/rules/:ruleGroupId/items/:ruleItemId', requireGuildAdmin, requirePerm('canManageRules'), async (req, res) => {
    try {
        const db = getDb(req.guildId);
        const group = db.prepare('SELECT * FROM rule_groups WHERE id = ?').get(req.params.ruleGroupId);
        if (!group) return res.status(404).json({ error: 'Rule group not found' });
        const item = db.prepare('SELECT * FROM rule_items WHERE id = ? AND groupId = ?').get(req.params.ruleItemId, group.id);
        if (!item) return res.status(404).json({ error: 'Rule item not found' });
        const { name, description } = req.body;
        const now = new Date().toISOString();
        if (name !== undefined) item.name = name.trim().slice(0, 200);
        if (description !== undefined) item.description = description.trim().slice(0, 2000);
        db.prepare('UPDATE rule_items SET name=?, description=?, updatedAt=? WHERE id=?').run(item.name, item.description, now, item.id);
        group._id = group.id;
        group.isActive = !!group.isActive;
        group.rules = db.prepare('SELECT * FROM rule_items WHERE groupId = ? ORDER BY "order" ASC').all(group.id);
        for (const ri of group.rules) ri._id = ri.id;
        res.json({ rule: group });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update rule item' });
    }
});

// DELETE /admin/rules/:id/items/:itemId
router.delete('/admin/rules/:ruleGroupId/items/:ruleItemId', requireGuildAdmin, requirePerm('canManageRules'), async (req, res) => {
    try {
        const db = getDb(req.guildId);
        db.prepare('DELETE FROM rule_items WHERE id = ? AND groupId = ?').run(req.params.ruleItemId, req.params.ruleGroupId);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete rule item' });
    }
});

module.exports = router;
