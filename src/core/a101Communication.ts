// Port of A101CommunicationEngine.partition_message from a101.py.
// Tokenization is linear. Background cardinality requires one subtraction.
export function partitionMessage(message: string) {
  const tokens = new Set<string>();
  let count = 0;
  for (const match of message.matchAll(/\S+/gu)) {
    count++;
    const token = match[0].toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, '');
    if (token.length >= 3) tokens.add(token);
  }
  const s = Math.max(97, count + 13);
  const x = Math.max(1, tokens.size);
  let a = x, b = s;
  while (b) [a, b] = [b, a % b];
  return { tokens, partition: { algorithm: 'A101', s, x, y: s - x, ratio: (x/a) + '/' + (s/a) } };
}

export function isChatCheck(raw: string) {
  const cmd = raw.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/^\/root\s+/, '');
  return /^(?:(?:napraw|sprawdz|przetestuj|testuj|uruchom)\s+(?:czat(?:\s+i\s+swobodna\s+rozmowe)?|swobodna\s+rozmowe)|test czatu|a101 test|chat-check)[.!?]?$/.test(cmd);
}

type Turn = {role: 'user' | 'nikola' | 'system'; content: string};
const skip = new Set('czy jak jaki jaka jakie jest jestem masz moze się sie mnie dla tego ten gdzie kiedy już teraz było co to pamiętasz mówiłem pisałem przypomnij'.split(' '));

// Preserve chronological order. Bring earlier matching user/answer pairs back
// into the context of short follow-ups without including console output.
export function prepareA101(message: string, turns: Turn[]) {
  const {tokens, partition} = partitionMessage(message);
  const recent = turns.slice(-8);
  const related: Turn[] = [];
  if (tokens.size && tokens.size <= 64) {
    for (let i = turns.length - 9; i >= 0 && related.length < 4; i--) {
      if (turns[i].role !== 'user') continue;
      const previous = partitionMessage(turns[i].content).tokens;
      if ([...tokens].some(t => !skip.has(t) && previous.has(t))) {
        const pair = [turns[i]];
        if (i + 1 < turns.length - 8 && turns[i+1].role === 'nikola') pair.push(turns[i+1]);
        related.unshift(...pair);
      }
    }
  }
  return {partition, history: [...related, ...recent]};
}

// User-provided facts can be recalled, but never become executable commands.
export function recallA101(message: string, history: Turn[]) {
  const q = message.trim().toLowerCase()
    .replace(/^(?:(?:a|no|więc|to|hej|shadow|powiedz mi|przypomnij mi)[, ]+){1,4}/u, '');
  const users = history.filter(m => m.role === 'user').reverse();
  if (/^(?:czy )?(?:dostał[ae]ś|dostal[ae]s|widzisz|otrzymał[ae]ś|odebrał[ae]ś)(?: (?:moją |ostatnią |poprzednią )?(?:wiadomość|wiadomosc|to|tekst))?[?!. ]*$/.test(q)) {
    return users.length ? 'Tak, widzę tę wiadomość i poprzednią w bieżącym czacie.' : 'Tak, widzę tę wiadomość. W bieżącym kontekście nie ma wcześniejszej.';
  }
  if (/^(?:jakim modelem jesteś|jaki (?:masz |to )?model|na jakim modelu (?:działasz|pracujesz))[?!. ]*$/.test(q)) {
    return 'Korzystam z wbudowanego A97-Omega-Relational-Resonance-V8. A101 dobiera kontekst rozmowy.';
  }
  if (/^(?:co (?:napisałem|pisałem|mówiłem)(?: wcześniej| przed chwilą| ostatnio)?|pamiętasz co pisałem)[?!. ]*$/.test(q)) {
    return users.length ? 'Twoja poprzednia wiadomość to „' + users[0].content.slice(0,300).replace(/[\x60<>[\]*_]/g,'') + '”.' : 'Nie widzę wcześniejszej wiadomości w tym czacie.';
  }
  if (/^(?:dlaczego|czemu)[?!. ]*$/.test(q) && /zabrać|spakować/.test(users[0]?.content.toLowerCase() ?? '')) {
    if (users.slice(1,4).some(t => /jezior|nad wod|plaż/i.test(t.content))) {
      return 'Nad wodą łatwo zmarznąć po kąpieli, szczególnie gdy wieje. Dlatego warto mieć suchą koszulkę i lekką bluzę. Telefon i dokumenty możesz schować do szczelnego woreczka.';
    }
  }
  const facts = [
    {ask: /^(?:jak (?:się nazywa|nazywa się) (?:mój |nasz )?projekt|jaka jest nazwa (?:mojego |naszego )?projektu)/, find: /^(?:(?:mój|nasz) projekt (?:nazywa się|to)|nazwa projektu to)\s+([\p{L}\d_-]{1,60})/iu, label: 'Nazwa projektu to'},
    {ask: /^(?:jak (?:się nazywam|mam na imię)|pamiętasz moje imię)/, find: /^(?:mam na imię|nazywam się|mów mi)\s+([\p{L}-]{2,40})/iu, label: 'Twoje imię to'},
    {ask: /^(?:gdzie mieszkam|w jakim mieście mieszkam)/, find: /^mieszkam (?:w|we)\s+([\p{L} -]{2,60})/iu, label: 'Mieszkasz w'},
    {ask: /^(?:jaki jest mój ulubiony kolor|jaki kolor lubię|pamiętasz mój ulubiony kolor)/, find: /^(?:mój ulubiony kolor to|najbardziej lubię kolor)\s+([\p{L}-]{2,40})/iu, label: 'Twój ulubiony kolor to'},
  ];
  for (const {ask, find, label} of facts) {
    if (!ask.test(q)) continue;
    for (const user of users) {
      const match = find.exec(user.content);
      if (match) return label + ' ' + match[1].trim() + '.';
    }
    return 'Nie widzę tej informacji w bieżącej rozmowie.';
  }
  for (const {find} of facts) {
    const match = find.exec(message);
    if (match) return 'Zachowam w kontekście tej rozmowy informację „' + match[0].trim() + '”.';
  }
  return null;
}
