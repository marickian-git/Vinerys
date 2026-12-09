// Istoricul unui vin (1.2): fiecare înregistrare din wine_log devine un mesaj { key, values } pentru messages/*.json → history.
// Funcții pure; textele sunt traduse în componentă.

const HIDDEN_FIELDS = new Set(['pairing', 'pairingKey', 'updatedAt', 'createdAt']);

export function describeLog(log) {
  const d = log.details ?? {};
  switch (log.action) {
    case 'ADDED':
      if (d.restock) return { key: d.source ? 'restockFrom' : 'restock', values: { count: Number(d.quantity) || 1, source: d.source ?? '' } };
      if (typeof d.source === 'string' && d.source.startsWith('import')) return { key: 'imported', values: { count: Number(d.quantity) || 1 } };
      return { key: 'added', values: { count: Number(d.quantity) || 1 } };
    case 'UPDATED': {
      const fields = Object.keys(d.changes ?? {}).filter((field) => !HIDDEN_FIELDS.has(field));
      if (fields.length === 1 && fields[0] === 'isFavorite') return { key: d.changes.isFavorite.to ? 'favorited' : 'unfavorited', values: {} };
      if (!fields.length) return null;
      return { key: 'updated', values: {}, fields };
    }
    case 'CONSUMED':
      return { key: 'consumed', values: { count: Number(d.quantityConsumed) || 1, left: Number(d.remainingQuantity) || 0 } };
    case 'TASTED':
      return d.rating ? { key: 'tastedRating', values: { rating: d.rating } } : { key: 'tasted', values: {} };
    case 'MOVED':
      return { key: 'moved', values: { rack: d.rack ?? '', slot: d.slot ?? '' } };
    case 'SOLD':
    case 'GIFTED':
    case 'DELETE':
    case 'SCAN_AI':
      return { key: log.action.toLowerCase(), values: {} };
    default:
      return null;
  }
}

/**
 * Autorul se arată doar când contează: în istoric apar mai mulți oameni sau altcineva decât cine se uită.
 * Înregistrările vechi (fără actorId) sunt ale proprietarului (userId).
 */
export function showActors(logs, viewerId) {
  const actors = new Set(logs.map((log) => log.actorId ?? log.userId));
  return actors.size > 1 || (actors.size === 1 && !actors.has(viewerId));
}
