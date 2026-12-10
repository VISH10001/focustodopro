// Profile display belongs to the authenticated account, not a global default.
const clean = value => typeof value === 'string' ? value.trim() : '';
export function normalizeProfileSettings(settings, user) {
  const email = user?.isLocal ? '' : clean(user?.email);
  const metadata = user?.user_metadata || {};
  const fallback = clean(metadata.username) || clean(metadata.full_name) || clean(metadata.name) || email.split('@')[0] || 'Offline user';
  const name = clean(settings.username);
  const oldEmail = clean(settings.email);
  const owner = clean(settings.profileOwnerId);
  const id = clean(user?.id);
  const legacyDefault = !owner && !oldEmail;
  const wrongOwner = Boolean(owner && owner !== id);
  const wrongLegacyEmail = Boolean(!owner && oldEmail && oldEmail.toLowerCase() !== email.toLowerCase());
  return {...settings, username: wrongOwner || legacyDefault || wrongLegacyEmail || !name ? fallback : name, email, avatarUrl: wrongOwner || wrongLegacyEmail ? '' : (settings.avatarUrl || ''), profileOwnerId: id};
}
