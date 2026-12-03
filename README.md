# blackout-data

Дзеркало графіків відключень для програми «Блекаут». Нормалізовані JSON публікуються на GitHub Pages:

```
https://<owner>.github.io/blackout-data/v1/<regionId>.json   # одна область
https://<owner>.github.io/blackout-data/v1/index.json        # стан усіх областей
https://<owner>.github.io/blackout-data/privacy/             # політика конфіденційності програми
```

Дані — з публічних спільнотних репозиторіїв:
[uapowerguardkit/outage-data-ua](https://github.com/uapowerguardkit/outage-data-ua) (MIT) і
[yaroslav2901/OE_OUTAGE_DATA](https://github.com/yaroslav2901/OE_OUTAGE_DATA).
Неофіційні дані: актуальний графік — на сайті вашого обленерго.
Помилки в даних обленерго (OE_OUTAGE_DATA): https://t.me/OUTAGE_CHAT.

Код у `src/schedule/` і `scripts/mirror/` згенеровано з репозиторію програми (`scripts/mirror/export.sh`),
не редагуйте його тут — змініть у програмі й експортуйте заново.

`index.json`: `fresh` — щойно оновлено; `kept` — джерело недоступне, лишилась попередня версія;
`missing` — даних немає.
