# Datos de Butaca

Todo lo que se carga a mano vive acá, no en el código de la web.

| Archivo | Qué tiene |
|---|---|
| `eventos.json` | Eventos que ESPN no trae solo (finales, F1, rugby, NFL en México, etc.). Un evento por línea. |
| `canales.json` | `WATCH`: canal por torneo y país. `TV_MX` y `NFL_MX`: canal por partido en México. Clave de `TV_MX`: `Liga\|Local\|Visitante`, con los nombres completos que muestra la app (ej. `Premier League\|Tottenham\|Brighton`). |
| `canales.json` → `TV_PART` | Canal por partido y país en ligas repartidas (NBA). Clave: `Liga\|Local\|Visitante\|AAAA-MM-DD` (fecha en Argentina, nombres que muestra la app). Valor: `["en vivo", "repetición"]`. Sin dato, la NBA muestra NBA League Pass, que pasa todos. |
| `argentinos.json` | Argentinos por club (fútbol y rugby). |
| `argentina-2027.json` | Sorteo 2027: fixture del Apertura y cruces de Copa Argentina, hasta que ESPN los cargue. |
| `dakar.json` | Etapas del Dakar 2027 (hora UTC de la primera moto en el tramo cronometrado) y argentinos. Tras cada etapa: `"res"` (ganadores) y `"lines"` (puesto de cada argentino). Si un argentino abandona: sumar al final de su fila la etapa, ej. `"Etapa 4"`. |
| `padel.json` | Calendario, rankings FIP (con país) y partidos de las Finals. |

## Cómo se cambia un dato

1. Editar el JSON.
2. Correr `node scripts/build-data.js`: valida y actualiza `index.html`.
3. Commit de los dos archivos.

Si un dato está mal (hora inválida, partido terminado sin resultado, dos canales en vez de uno), el script falla, no toca la web, y GitHub no publica.
Los AVISOS no frenan, pero marcan lo que hay que revisar (resultados que faltan, canales con duda).
