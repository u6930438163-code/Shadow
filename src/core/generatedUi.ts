// Optional declarative message widgets. No executable code, external URL or arbitrary backend action.
export const UI_KINDS = ['infrastructure','model-config','agents','orbital','scene-3d','chart','table','form','controls','terminal','security','missions','network','files','code','diff','desktop','media','calendar','timer','devops','workflow','math','simulation','permissions','poll','tabs','checklist'] as const;
export type UiKind = typeof UI_KINDS[number];
export type UiField = {label:string; type:'text'|'number'|'range'|'checkbox'|'select'|'date'; value:string; min:number; max:number; options:string[]};
export type GeneratedUi = {kind:UiKind; title:string; description:string; text:string; secondaryText:string; items:string[]; columns:string[]; rows:string[][]; points:{label:string;value:number}[]; fields:UiField[]; chartType:'line'|'bar'|'pie'|'area'|'scatter'};
const str = (v:unknown,n=500) => typeof v==='string' ? v.slice(0,n) : '';
const arr = (v:unknown) => Array.isArray(v) ? v : [];
const obj = (v:unknown):Record<string,unknown> => v && typeof v==='object' && !Array.isArray(v) ? v as Record<string,unknown> : {};
const num = (v:unknown,fallback=0) => typeof v==='number' && Number.isFinite(v) ? Math.max(-1e9,Math.min(1e9,v)) : fallback;
export function validateGeneratedUi(value:unknown):GeneratedUi|null {
 const o=obj(value);
 if (!UI_KINDS.includes(o.kind as UiKind)) return null;
 const fields=arr(o.fields).slice(0,20).map(v=>{const f=obj(v); const type=['text','number','range','checkbox','select','date'].includes(String(f.type))?f.type as UiField['type']:'text'; const min=num(f.min,0), max=Math.max(min,num(f.max,100)); return {label:str(f.label,100)||'Pole',type,value:typeof f.value==='boolean'||typeof f.value==='number'?String(f.value):str(f.value),min,max,options:arr(f.options).slice(0,30).map(x=>str(x,120)).filter(Boolean)};});
 return {kind:o.kind as UiKind,title:str(o.title,160)||String(o.kind),description:str(o.description,1000),text:str(o.text,16000),secondaryText:str(o.secondaryText,16000),items:arr(o.items).slice(0,60).map(x=>str(x,300)).filter(Boolean),columns:arr(o.columns).slice(0,12).map(x=>str(x,100)),rows:arr(o.rows).slice(0,200).map(r=>arr(r).slice(0,12).map(c=>typeof c==='number'||typeof c==='boolean'?String(c):str(c,500))),points:arr(o.points).slice(0,100).map(p=>{const q=obj(p);return {label:str(q.label,100),value:num(q.value)};}),fields,chartType:['line','bar','pie','area','scatter'].includes(String(o.chartType))?o.chartType as GeneratedUi['chartType']:'bar'};
}
export function parseGeneratedUi(content:string):{text:string;widgets:GeneratedUi[]} {
 const widgets:GeneratedUi[]=[];
 if (!content.includes('shadow-ui')) return {text: content, widgets};
 const text=content.replace(/(?:^|\n)\x60{3}shadow-ui[ \t]*\r?\n([\s\S]*?)\r?\n\x60{3}(?=\r?\n|$)/g,(block,body:string)=>{
  if(body.length>64000||widgets.length>=8)return block;
  try {const values=JSON.parse(body);const parsed=(Array.isArray(values)?values:[values]).slice(0,8-widgets.length).map(validateGeneratedUi);if(!parsed.length||parsed.some(v=>!v))return block;widgets.push(...parsed as GeneratedUi[]);return '\n';}catch{return block;}
 });
 return {text:text.trim(),widgets};
}
export const GENERATED_UI_INSTRUCTION = [
  'Czat obsługuje interaktywne panele. Korzystaj z nich, gdy pomagają wykonać zadanie lub użytkownik o nie prosi.',
  'Do porównań stosuj table lub chart, do kroków checklist, do ustawień form, do wyborów poll, do podglądu zmian diff, do zasobów infrastructure, do obsługi powłoki terminal.',
  'W zwykłej rozmowie odpowiadaj naturalnie. Nie wymyślaj pomiarów. Nie wpisuj poleceń do terminala za użytkownika.',
  'Pisz tak szczegółowo, jak wymaga pytanie. Nie skracaj kodu ani opisów na życzenie pełnej wersji.',
  'Po objaśnieniu dodaj osobny blok Markdown shadow-ui z poprawnym JSON (obiekt lub tablica, maksymalnie 8 paneli).',
  'Przykład składni:',
  '```shadow-ui',
  '{"kind":"checklist","title":"Weryfikacja","items":["Uruchom testy","Sprawdź wynik"]}',
  '```',
  'Dozwolone kind: ' + UI_KINDS.join(', ') + '.',
  'Każdy panel ma kind i title. Opcjonalne pola: description, text, secondaryText, items (teksty), columns, rows (tablice komórek), points ([{label,value}]), chartType (line/bar/pie/area/scatter), fields ([{label,type:text/number/range/checkbox/select/date,value,min,max,options}]).',
  'Panele nie wykonują operacji automatycznie. Nie umieszczaj kodu wykonawczego w konfiguracji.',
].join('\n');
