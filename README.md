# ATLAS

*Explore. Simulate. Discover. Experience.*

ATLAS je plánovaná 3D webová aplikácia na skúmanie Zeme, leteckej a námornej dopravy, satelitov a vesmíru. Používateľom umožní sledovať dostupné živé dáta, simulovať plynutie času a plánovať pozorovanie oblohy.

[Špecifikácia v1.1](ATLAS_SPECIFICATION.md) opisuje 8 modulov, 29 funkcií, architektúru a plán vývoja.

## Stav projektu

Repozitár zatiaľ obsahuje dokumentáciu. Prvým krokom je **v0.1 — Foundation** s responzívnym menu a interaktívnym glóbusom v CesiumJS. Prvé demo vo v0.4 umožní vybrať miesto, nájsť prelet ISS a prehrať ho zo zdieľaného odkazu.

Projekt bude používať pnpm workspaces. Vývoj začne v `apps/web` s Reactom, TypeScriptom a Vite. Pri integrácii externých dát pribudne `apps/api` s Hono na Node.js a spoločné schémy v `packages/contracts`.
