
import { supabase } from './lib/supabase.js';

const requestView = document.getElementById('admin-request-view');
const form = document.getElementById('admin-request-form');
const emailInput = document.getElementById('admin-email');
const submitButton = document.getElementById('admin-request-submit');
const statusElement = document.getElementById('admin-status');

const loadingView = document.getElementById('admin-loading');
const dashboardView = document.getElementById('admin-dashboard');

const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

const pendingContainer = document.getElementById('pending-messages');
const publishedContainer = document.getElementById('published-messages');
const dashboardStatus = document.getElementById('dashboard-status');

const statTotal = document.getElementById('stat-total');
const statPending = document.getElementById('stat-pending');
const statApproved = document.getElementById('stat-approved');

let turnstileWidgetId = null;
let turnstileToken = '';

function clearAdminInactivityTimers() {
	if (adminInactivityTimer) {
		clearTimeout(adminInactivityTimer);
		adminInactivityTimer = null;
	}

	if (adminWarningTimer) {
		clearTimeout(adminWarningTimer);
		adminWarningTimer = null;
	}
}

function resetAdminInactivityTimer() {
	if (dashboardView.hidden) return;

	clearAdminInactivityTimers();

	adminLastActivity = Date.now();
	adminWarningShown = false;

	adminWarningTimer = setTimeout(() => {
		if (!dashboardView.hidden) {
			adminWarningShown = true;
			setDashboardStatus(
				'You will be logged out in 1 minute due to inactivity.',
				'error'
			);
		}
	}, ADMIN_INACTIVITY_LIMIT - ADMIN_WARNING_TIME);

	adminInactivityTimer = setTimeout(() => {
		if (!dashboardView.hidden) {
			setDashboardStatus(
				'Your session expired due to inactivity. Logging out...',
				'error'
			);

			logout();
		}
	}, ADMIN_INACTIVITY_LIMIT);
}

const adminActivityEvents = [
	'mousedown',
	'keydown',
	'touchstart',
	'click',
	'scroll'
];

adminActivityEvents.forEach((eventName) => {
	document.addEventListener(
		eventName,
		() => {
			if (!dashboardView.hidden) {
				resetAdminInactivityTimer();
			}
		},
		{ passive: true }
	);
});

function logAdminError(context, error) {
	if (import.meta.env.DEV) {
		console.error(context, error);
	} else {
		console.error(context);
	}
}

function setStatus(message, type = '') {
	statusElement.textContent = message;
	statusElement.dataset.type = type;
}

function setDashboardStatus(message, type = '') {
	dashboardStatus.textContent = message;
	dashboardStatus.dataset.type = type;
}

function showLoading(message) {
	requestView.hidden = true;
	dashboardView.hidden = true;
	loadingView.hidden = false;
	loadingView.textContent = message;
}

let adminRealtimeChannel = null;
let adminRefreshInterval = null;
const ADMIN_INACTIVITY_LIMIT = 15 * 60 * 1000;
const ADMIN_WARNING_TIME = 60 * 1000;

let adminInactivityTimer = null;
let adminWarningTimer = null;
let adminLastActivity = Date.now();
let adminWarningShown = false;

function showDashboard() {
	requestView.hidden = true;
	dashboardView.hidden = false;

	resetAdminInactivityTimer();

	loadMessages();

	// Prevent duplicate subscriptions
	if (!adminRealtimeChannel) {
		adminRealtimeChannel = supabase
			.channel('admin-guestbook-live')
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'guestbook_messages'
				},
				() => {
					loadMessages({ silent: true });
				}
			)
			.subscribe((_status, error) => {
				if (error) {
					logAdminError('Admin Realtime error:', error);
				}
			});
	}

	// Fallback refresh every 10 seconds
	if (!adminRefreshInterval) {
		adminRefreshInterval = setInterval(() => {
			if (!document.hidden && !dashboardView.hidden) {
				loadMessages({ silent: true });
			}
		}, 10000);
	}
}

// -----------------------------
// Turnstile
// -----------------------------

function initializeTurnstile() {
	if (!turnstileSiteKey) {
		setStatus('Turnstile site key is missing.', 'error');
		return;
	}

	if (!window.turnstile) {
		setTimeout(initializeTurnstile, 200);
		return;
	}

	turnstileWidgetId = window.turnstile.render('#turnstile-container', {
		sitekey: turnstileSiteKey,

		callback(token) {
			turnstileToken = token;
			submitButton.disabled = false;
			setStatus('');
		},

		'expired-callback'() {
			turnstileToken = '';
			submitButton.disabled = true;
			setStatus('Security verification expired. Please verify again.', 'error');
		},

		'error-callback'() {
			turnstileToken = '';
			submitButton.disabled = true;
			setStatus('Security verification failed. Please try again.', 'error');
		}
	});
}

// -----------------------------
// Authentication
// -----------------------------

async function verifyLoginToken(token) {
	showLoading('Verifying your secure login link...');

	try {
		const { data, error } = await supabase.functions.invoke(
			'verify-admin-link',
			{
				body: { token }
			}
		);

		if (error) throw error;

		if (
			!data ||
			typeof data.tokenHash !== 'string' ||
			data.type !== 'magiclink'
		) {
			throw new Error('Invalid verification response.');
		}

		showLoading('Establishing your admin session...');

		const { data: authData, error: authError } =
			await supabase.auth.verifyOtp({
				token_hash: data.tokenHash,
				type: 'magiclink'
			});

		if (authError) throw authError;

		if (!authData.session || !authData.user) {
			throw new Error('Supabase session could not be established.');
		}

		const { data: isAdmin, error: adminError } =
			await supabase.rpc('is_guestbook_admin');

		if (adminError || isAdmin !== true) {
			await supabase.auth.signOut();
			throw new Error('Admin authorization failed.');
		}

		showDashboard();

	} catch (error) {
		logAdminError('Admin authentication failed:', error);

		loadingView.hidden = true;
		dashboardView.hidden = true;
		requestView.hidden = false;

		setStatus(
			'This login link is invalid, expired, or already used. Request a new one.',
			'error'
		);

		initializeTurnstile();
	}
}

async function logout() {
	// Stop inactivity tracking
	clearAdminInactivityTimers();
	adminWarningShown = false;

	const { error } = await supabase.auth.signOut();

	// Stop dashboard background updates
	if (adminRefreshInterval) {
		clearInterval(adminRefreshInterval);
		adminRefreshInterval = null;
	}

	if (adminRealtimeChannel) {
		await supabase.removeChannel(adminRealtimeChannel);
		adminRealtimeChannel = null;
	}

	if (error) {
		logAdminError('Logout failed:', error);
		setDashboardStatus('Unable to log out. Please try again.', 'error');
		resetAdminInactivityTimer();
		return;
	}

	dashboardView.hidden = true;
	loadingView.hidden = true;
	requestView.hidden = false;

	setStatus('You have been logged out.', 'success');
	initializeTurnstile();
}

// -----------------------------
// Dashboard tabs
// -----------------------------

function switchTab(tabName) {
	document.querySelectorAll('.dashboard-tab').forEach((button) => {
		button.classList.toggle(
			'active',
			button.dataset.tab === tabName
		);
	});

	document.getElementById('pending-section').hidden =
		tabName !== 'pending';

	document.getElementById('published-section').hidden =
		tabName !== 'published';
}

document.querySelectorAll('.dashboard-tab').forEach((button) => {
	button.addEventListener('click', () => {
		switchTab(button.dataset.tab);
	});
});

// -----------------------------
// Message rendering
// -----------------------------

function createMessageCard(message) {
	const card = document.createElement('article');
	card.className = 'admin-message-card';

	const header = document.createElement('div');
	header.className = 'admin-message-header';

	const name = document.createElement('h4');
	name.textContent = message.name || 'Anonymous';

	const date = document.createElement('span');
	date.className = 'admin-message-date';

	date.textContent = message.created_at
		? new Date(message.created_at).toLocaleString()
		: 'Unknown date';

	header.append(name, date);

	const content = document.createElement('p');
	content.className = 'admin-message-content';
	content.textContent = message.message || '';

	const actions = document.createElement('div');
	actions.className = 'admin-message-actions';
	

	const statusButton = document.createElement('button');
	statusButton.type = 'button';

	if (message.approved) {
		statusButton.className = 'unapprove-button';
		statusButton.textContent = 'UNAPPROVE';

		statusButton.addEventListener('click', () => {
			updateMessage(message.id, { approved: false });
		});
	} else {
		statusButton.className = 'approve-button';
		statusButton.textContent = 'APPROVE';

		statusButton.addEventListener('click', () => {
			updateMessage(message.id, { approved: true });
		});
	}

	actions.appendChild(statusButton);

	const deleteButton = document.createElement('button');
	deleteButton.type = 'button';
	deleteButton.className = 'delete-button';
	deleteButton.textContent = 'DELETE';

	deleteButton.addEventListener('click', () => {
		deleteMessage(message.id);
	});

	actions.appendChild(deleteButton);
	card.append(header, content, actions);

	return card;
}

function renderMessages(messages) {
	pendingContainer.replaceChildren();
	publishedContainer.replaceChildren();

	const pendingMessages = messages.filter((message) => !message.approved);
	const publishedMessages = messages.filter((message) => message.approved);

	statTotal.textContent = messages.length;
	statPending.textContent = pendingMessages.length;
	statApproved.textContent = publishedMessages.length;

	if (pendingMessages.length === 0) {
		const empty = document.createElement('p');
		empty.className = 'dashboard-empty';
		empty.textContent = 'No messages awaiting approval.';
		pendingContainer.appendChild(empty);
	} else {
		pendingMessages.forEach((message) => {
			pendingContainer.appendChild(createMessageCard(message));
		});
	}

	if (publishedMessages.length === 0) {
		const empty = document.createElement('p');
		empty.className = 'dashboard-empty';
		empty.textContent = 'No published messages yet.';
		publishedContainer.appendChild(empty);
	} else {
		publishedMessages.forEach((message) => {
			publishedContainer.appendChild(createMessageCard(message));
		});
	}
}

// -----------------------------
// Database operations
// -----------------------------

let latestAdminLoadRequest = 0;

async function loadMessages({ silent = false } = {}) {
	const requestId = ++latestAdminLoadRequest;

	if (!silent) {
		setDashboardStatus('Loading guestbook messages...');
	}

	const { data, error } = await supabase
		.from('guestbook_messages')
		.select('*')
		.order('created_at', { ascending: false });

	// Ignore outdated requests
	if (requestId !== latestAdminLoadRequest) return;

	if (error) {
		logAdminError('Message loading failed:', error);

		if (!silent) {
			setDashboardStatus(
				'Unable to load messages. Check your admin authorization and RLS policies.',
				'error'
			);
		}

		return;
	}

	renderMessages(data || []);

	if (!silent) {
		setDashboardStatus('');
	}
}

async function updateMessage(id, updates) {
	const isApproving = updates.approved === true;

	setDashboardStatus(
		isApproving ? 'Approving message...' : 'Moving message to pending...'
	);

	const { error } = await supabase
		.from('guestbook_messages')
		.update(updates)
		.eq('id', id);

	if (error) {
		logAdminError('Message update failed:', error);
		setDashboardStatus('Unable to update this message.', 'error');
		return;
	}

	setDashboardStatus(
		isApproving
			? 'Message approved successfully.'
			: 'Message moved to pending successfully.',
		'success'
	);

	await loadMessages();
}

async function deleteMessage(id) {
	if (!window.confirm('Are you sure you want to permanently delete this message?')) {
		return;
	}

	setDashboardStatus('Deleting message...');

	const { error } = await supabase
		.from('guestbook_messages')
		.delete()
		.eq('id', id);

	if (error) {
		logAdminError('Message deletion failed:', error);
		setDashboardStatus('Unable to delete this message.', 'error');
		return;
	}

	setDashboardStatus('Message deleted successfully.', 'success');
	await loadMessages();
}

// -----------------------------
// Login link request
// -----------------------------

form.addEventListener('submit', async (event) => {
	event.preventDefault();

	const email = emailInput.value.trim();

	if (!email || !turnstileToken) {
		setStatus(
			'Enter your email and complete the security verification.',
			'error'
		);
		return;
	}

	submitButton.disabled = true;
	submitButton.textContent = 'SENDING...';
	setStatus('Requesting your secure login link...');

	try {
		const { error } = await supabase.functions.invoke(
			'request-admin-link',
			{
				body: {
					email,
					turnstileToken
				}
			}
		);

		if (error) throw error;

		setStatus(
			'If the address is authorized, a login link will be sent. Check your inbox.',
			'success'
		);

		emailInput.value = '';
	} catch (error) {
		logAdminError('Admin login request failed:', error);

		setStatus(
			'Unable to process your request. Please try again later.',
			'error'
		);
	} finally {
		turnstileToken = '';

		if (window.turnstile && turnstileWidgetId !== null) {
			window.turnstile.reset(turnstileWidgetId);
		}

		submitButton.textContent = 'REQUEST LOGIN LINK';
		submitButton.disabled = true;
	}
});

// -----------------------------
// Dashboard controls
// -----------------------------

document.getElementById('admin-logout').addEventListener('click', logout);

// -----------------------------
// Page initialization
// -----------------------------

async function initializePage() {
	const url = new URL(window.location.href);
	const loginToken = url.searchParams.get('token');

	if (loginToken) {
		window.history.replaceState(
			{},
			document.title,
			window.location.pathname
		);

		await verifyLoginToken(loginToken);
		return;
	}

	const {
		data: { session },
		error: sessionError
	} = await supabase.auth.getSession();

	if (sessionError) {
		logAdminError('Session check failed:', sessionError);
		await supabase.auth.signOut();
		initializeTurnstile();
		return;
	}

	if (session) {
		const { data: isAdmin, error: adminError } =
			await supabase.rpc('is_guestbook_admin');

		if (!adminError && isAdmin === true) {
			showDashboard();
			return;
		}

		console.warn('Existing session does not belong to an admin.');

		await supabase.auth.signOut();
	}

	initializeTurnstile();
}

initializePage();
