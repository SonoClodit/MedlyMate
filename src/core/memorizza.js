// Scrittura nello storage del browser che dice la verità: true solo se il dato è stato davvero scritto.
// Quota piena, storage bloccato o assente → false (prima l'errore veniva ingoiato e l'app mostrava un falso successo).
export function scriviInStorage(storage, chiave, valore) {
  try {
    if (!storage) return false;
    if (valore === undefined || valore === null) storage.removeItem(chiave);
    else storage.setItem(chiave, JSON.stringify(valore));
    return true;
  } catch { return false; }
}
