// Scores a contact-form submission. Spam is still stored (flagged) so nothing is lost;
// it is only kept out of the mailbox. The same file is used on all four sites.

const SHORTENERS = /\b(telegra\.ph|t\.me|bit\.ly|tinyurl\.com|catchl\.ink|goo\.gl|cutt\.ly|is\.gd|rb\.gy|shorturl\.at|lnk\.to|linktr\.ee)\b/i;
const LINK = /(https?:\/\/|www\.)\S+/i;

const SEO = /\b(seo|search engine|search index|google'?s? (search|1st|first|rank)|(1st|first) page|backlinks?|rank(ing|ed|s)? (higher|well|better|on google)|not ranking|website (traffic|visibility|redesign|audit)|online visibility|search results?|web search|organic traffic|keywords? research|domain authority|guest post)\b/i;
const PRIZE = /(\$\s?\d[\d,.]{2,}|\bjackpot\b|\bpromo code\b|\bbtc\b|\bbitcoin\b|\bcrypto(currency)?\b|\bcasino\b|\blamborghini\b|\brolls-royce\b|\bplaystation\b|\bper (day|month)\b|\bearn(ing)? (money|\$)|\bproof of payment\b|\binvestment opportunit)/i;
const PITCH = /\b(followers|ig growth|instagram (growth|service)|explainer video|promotional video|impactful video|free (audit|mockup|sample|proposal|quote for your website)|we (help businesses|recently built|can place)|boost your (website|sales|online)|grow your (business|brand) online|lead generation|b2b (data|leads|clients)|freeb2bdata|business (leads|listings)|company data|private proxies|proxy offer|in front of millions|outsourc(e|ing)|virtual assistant|web ?design (services|agency)|mobile app development)\b/i;

// Messages bots send unchanged, in any of a dozen languages.
const BOILERPLATE = [
  /^i would like more information\.? please contact me by e-?mail/i,
  /^(sign me up for your mailing list|i want to subscribe to your newsletter|please send me your latest news and offers)/i,
  /\b(quer[ií]a saber (tu|su|o seu) pre[cz]i?o|wanted to know your price|muốn biết giá|gribēju zināt .*cenu|zure prezioa jakin|volevo sapere il (tuo|vostro) prezzo|хотел узнать ваш(у)? цен|chciałem poznać (twoją|waszą) cenę|je voulais connaître votre prix|ich wollte ihren preis wissen)/i
];

// Subject line of the "what is your price" bot: "Hello    write about     price"
const BOT_SUBJECT = /^(hi|hello|hallo|aloha|hola)[,\s]+(i\s+)?(am\s+)?(write|writing|wrote)\s+about\b/i;

const norm = s => String(s ?? '').replace(/\s+/g, ' ').trim();

function upperRatio(s) {
  const letters = s.replace(/[^\p{L}]/gu, '');
  if (letters.length < 30) return 0;
  const upper = letters.replace(/[^\p{Lu}]/gu, '').length;
  return upper / letters.length;
}

function looksLikeGibberish(s) {
  const t = norm(s);
  if (t.length < 20) return false;
  // one long "word" without spaces, or a long run of consonants
  if (!t.includes(' ') && !LINK.test(t)) return true;
  return /[bcdfghjklmnpqrstvwxz]{9,}/i.test(t);
}

export const SPAM_THRESHOLD = 3;

/**
 * @param {{name?:string,email?:string,subject?:string,message?:string}} f form fields
 * @param {string[]} hosts this site's own domain names (current and former)
 * @returns {{spam:boolean, score:number, reasons:string[]}}
 */
export function checkSpam(f, hosts = []) {
  const name = norm(f.name), email = norm(f.email).toLowerCase(), subject = norm(f.subject), message = norm(f.message);
  const text = `${subject} ${message}`;
  const reasons = [];
  let score = 0;
  const add = (n, why) => { score += n; reasons.push(why); };

  const own = hosts.map(h => String(h).toLowerCase().replace(/^www\./, '')).filter(Boolean);
  const emailDomain = email.split('@')[1] || '';

  if (/^search-/.test(emailDomain) || own.some(h => emailDomain !== h && emailDomain.includes(h.split('.')[0]) && emailDomain.includes('-'))) add(4, 'sender domain imitates this site');
  if (LINK.test(name) || own.some(h => name.toLowerCase().includes(h))) add(3, 'link or site name in the name field');
  if (SHORTENERS.test(text)) add(3, 'link shortener');
  else if (LINK.test(text)) add(own.some(h => new RegExp(`(https?://|www\\.)(www\\.)?${h.replace(/\./g, '\\.')}`, 'i').test(text)) ? 3 : 2, 'contains a link');
  if (own.some(h => text.toLowerCase().includes(h))) add(2, 'mentions this site by its domain');
  if (SEO.test(text)) add(3, 'SEO offer');
  if (PRIZE.test(text)) add(3, 'prize or money offer');
  if (PITCH.test(text)) add(3, 'marketing pitch');
  if (BOILERPLATE.some(r => r.test(message)) || BOT_SUBJECT.test(subject)) add(3, 'known bot text');
  if (upperRatio(text) > 0.6) add(2, 'mostly capital letters');
  if (looksLikeGibberish(message) || looksLikeGibberish(name)) add(3, 'random characters');

  return { spam: score >= SPAM_THRESHOLD, score, reasons };
}
