# three.js

`three.min.js` to części biblioteki [three.js](https://threejs.org) w wersji 0.188.0 (licencja MIT, `LICENSE-three.txt`), złożone w jeden zwykły skrypt z globalnym obiektem `THREE`. Gra działa dzięki temu bez sieci i bez budowania, także z pliku otwartego dwuklikiem.

Biblioteka ma własne źródło liczb losowych (`three-random.js`), żeby nie zużywać liczb losowych gry. Lista używanych części jest w `three-entry.js`. Gdy potrzebna jest kolejna, dopisz ją tam i złóż plik od nowa, w pustym folderze poza repozytorium:

```bash
npm init -y && npm install three@0.188.0 esbuild
cp <repo>/game/vendor/three-*.js .
npx esbuild three-entry.js --bundle --minify --format=iife --global-name=THREE \
  --define:Math.random=threeRandom --inject:./three-random.js \
  --target=safari16 --legal-comments=inline --outfile=three.min.js
cp three.min.js <repo>/game/vendor/
```
