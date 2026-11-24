/**
 * MedlyMate – crea il Modulo Google per tarare il carico di studio sugli esami del 1° anno di Medicina (UniTS).
 *
 * Come si usa (serve un computer, 2 minuti):
 * 1. Apri https://script.google.com e crea un nuovo progetto.
 * 2. Cancella il codice di esempio e incolla tutto questo file.
 * 3. Scegli la funzione creaModulo e premi Esegui. Google chiede il permesso di creare moduli e fogli nel tuo Drive.
 * 4. Nel Registro esecuzioni trovi il link da mandare ai colleghi e il link del Foglio con le risposte.
 *
 * Il modulo è anonimo: non raccoglie nome né email.
 */

// Esami del 1° anno di Medicina e Chirurgia, piano di studi 2025/26 (da src/data/piani.json).
const ESAMI = [
  ['Biologia', 6],
  ['Fisica', 6],
  ['Chimica e propedeutica biochimica', 6],
  ['Genetica medica e biologia molecolare', 7],
  ['Statistica medica', 1],
  ['Biochimica', 7],
  ['Istologia ed embriologia', 8],
  ['Scienze umane', 3],
  ["Anatomia dell'apparato locomotore", 3],
  ['Lingua inglese – livello B2', 3],
  ['Inglese medico e communication skills', 2],
];

function creaModulo() {
  const form = FormApp.create('Quanto si studia al 1° anno di Medicina? (UniTS)');
  form.setDescription(
    'Raccolgo i tempi di studio reali degli esami del 1° anno di Medicina a Trieste per tarare MedlyMate, ' +
    'un’app che pianifica lo studio fino alla data d’esame.\n\n' +
    'Il modulo è anonimo: non chiede nome né email. Servono circa 5 minuti. ' +
    'Rispondi solo per gli esami che hai già dato: per gli altri scegli “No” e passi al successivo.\n\n' +
    'Per “ore di studio” intendiamo lo studio individuale o di gruppo, senza contare le ore di lezione.'
  );
  form.setCollectEmail(false);
  form.setProgressBar(true);
  form.setConfirmationMessage('Grazie! Le tue risposte aiutano a stimare meglio quanto studio serve per ogni esame.');

  const numero = (min, max) => FormApp.createTextValidation()
    .setHelpText(`Scrivi un numero tra ${min} e ${max}`)
    .requireNumberBetween(min, max)
    .build();

  // Parte generale
  form.addMultipleChoiceItem()
    .setTitle('In che anno ti sei immatricolato/a a Medicina?')
    .setChoiceValues(['2025/26', '2024/25', '2023/24', 'Prima del 2023'])
    .setRequired(true);
  form.addMultipleChoiceItem()
    .setTitle('Quante lezioni del 1° anno hai seguito?')
    .setChoiceValues(['Quasi tutte', 'Circa la metà', 'Poche o nessuna'])
    .setRequired(true);
  form.addTextItem()
    .setTitle('Nei periodi di esami, quante ore al giorno riuscivi a studiare in media?')
    .setHelpText('Un numero, anche con la virgola (per esempio 5,5)')
    .setValidation(numero(0, 16))
    .setRequired(true);

  // Una pagina per esame
  const pagine = [];
  const domandeDato = [];
  ESAMI.forEach(([nome, cfu]) => {
    const pagina = form.addPageBreakItem().setTitle(`${nome} (${cfu} CFU)`);
    pagine.push(pagina);
    domandeDato.push(form.addMultipleChoiceItem().setTitle(`Hai già dato ${nome}?`).setRequired(true));

    form.addTextItem()
      .setTitle('Quante ore hai studiato in tutto per questo esame?')
      .setHelpText('Senza contare le lezioni. Se l’hai dato più volte, somma tutto lo studio fino al tentativo superato (o all’ultimo)')
      .setValidation(numero(1, 1500))
      .setRequired(true);
    form.addMultipleChoiceItem()
      .setTitle('Queste ore le hai contate o stimate?')
      .setChoiceValues(['Contate (app, diario, timer)', 'Stima abbastanza precisa', 'Stima a occhio'])
      .setRequired(true);
    form.addTextItem()
      .setTitle('In quante settimane ti sei preparato/a?')
      .setValidation(numero(1, 52))
      .setRequired(true);
    form.addMultipleChoiceItem()
      .setTitle('Quanti tentativi ti sono serviti?')
      .setChoiceValues(['1', '2', '3', '4 o più', 'Non ancora superato'])
      .setRequired(true);
    form.addListItem()
      .setTitle('Voto finale')
      .setChoiceValues(['18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '30 e lode', 'Idoneità', 'Non ancora superato', 'Preferisco non dirlo'])
      .setRequired(true);
    form.addScaleItem()
      .setTitle('Rispetto a quanto pensavi all’inizio, lo studio è stato…')
      .setBounds(1, 5)
      .setLabels('molto meno', 'molto di più')
      .setRequired(true);
    form.addMultipleChoiceItem()
      .setTitle('Come hai studiato soprattutto?')
      .setChoiceValues(['Memorizzazione e ripetizione', 'Esercizi e problemi', 'Un misto delle due'])
      .setRequired(true);
  });

  // "No" salta alla pagina dell'esame successivo (o all'invio, per l'ultimo)
  domandeDato.forEach((domanda, i) => {
    const dopo = pagine[i + 1];
    domanda.setChoices([
      domanda.createChoice('Sì, superato', FormApp.PageNavigationType.CONTINUE),
      domanda.createChoice('Sì, ma non ancora superato', FormApp.PageNavigationType.CONTINUE),
      dopo ? domanda.createChoice('No', dopo) : domanda.createChoice('No', FormApp.PageNavigationType.SUBMIT),
    ]);
  });

  const foglio = SpreadsheetApp.create('Risposte – taratura MedlyMate 1° anno');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, foglio.getId());

  Logger.log('Link da mandare ai colleghi: ' + form.getPublishedUrl());
  Logger.log('Link per modificare il modulo: ' + form.getEditUrl());
  Logger.log('Foglio con le risposte: ' + foglio.getUrl());
}
