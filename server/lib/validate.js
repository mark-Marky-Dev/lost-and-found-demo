const { AppError } = require('./errors');
const { CATEGORIES, LOCATIONS } = require('./constants');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function fail(message) {
  throw new AppError(400, message);
}

function text(value, max) {
  return String(value == null ? '' : value)
    .trim()
    .slice(0, max + 1);
}

function todayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function validDateOnly(value) {
  if (!DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

function register(body) {
  const name = text(body.name, 120);
  const email = text(body.email, 190).toLowerCase();
  const password = String(body.password == null ? '' : body.password);
  if (name.length < 2) fail('Please enter your full name.');
  if (name.length > 120) fail('Name must be 120 characters or fewer.');
  if (!EMAIL_RE.test(email)) fail('Please enter a valid email address.');
  if (password.length < 6) fail('Password must be at least 6 characters.');
  if (password.length > 200) fail('Password must be 200 characters or fewer.');
  return { name, email, password };
}

function login(body) {
  const email = text(body.email, 190).toLowerCase();
  const password = String(body.password == null ? '' : body.password);
  if (!email || !password) fail('Please enter your email and password.');
  return { email, password };
}

function item(body) {
  const type = body.type === 'found' ? 'found' : body.type === 'lost' ? 'lost' : null;
  if (!type) fail('Please choose whether the item was lost or found.');
  const title = text(body.title, 120);
  if (title.length < 4) fail('Please give the item a clear title (at least 4 characters).');
  if (title.length > 120) fail('Title must be 120 characters or fewer.');
  if (!CATEGORIES.includes(body.category)) fail('Please choose a category.');
  if (!LOCATIONS.includes(body.location)) fail('Please choose where it was lost or found.');
  const date = text(body.date, 10);
  if (!date || !validDateOnly(date)) fail('Please choose a date.');
  if (date > todayISO()) fail('The date cannot be in the future.');
  const description = text(body.description, 1200);
  if (description.length < 15) {
    fail('Please describe the item in a little more detail (at least 15 characters).');
  }
  if (description.length > 1200) fail('Description must be 1200 characters or fewer.');
  const contactEmail = text(body.contactEmail, 190).toLowerCase();
  if (!EMAIL_RE.test(contactEmail)) fail('Please enter a valid contact email.');
  const contactPhone = text(body.contactPhone, 30);
  return {
    type,
    title,
    category: body.category,
    location: body.location,
    date,
    description,
    contactEmail,
    contactPhone
  };
}

function claimMessage(message) {
  const value = text(message, 600);
  if (value.length < 10) fail('Please add a little more detail to your claim.');
  if (value.length > 600) fail('Claims must be 600 characters or fewer.');
  return value;
}

function role(value) {
  if (value !== 'admin' && value !== 'user') fail('Role must be admin or user.');
  return value;
}

function autoApprove(value) {
  if (typeof value !== 'boolean') fail('autoApprove must be true or false.');
  return value;
}

module.exports = { register, login, item, claimMessage, role, autoApprove, todayISO };
