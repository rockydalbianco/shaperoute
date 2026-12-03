/**
 * «Nutrition» (TASK-489, ADR-0397): the diary of what the user eats and the
 * balance of the day's calories. On since the user chose to show it without
 * waiting for the native build (2026-12-02, «Sì, accendi subito»; ADR-0397,
 * precisazione 9). Reading workouts and active energy from Apple Health
 * stays off on its own switch (`HEALTH_ENERGY_ON`, health/energyModules.ts)
 * and the barcode reader comes with that build: until then the energy used
 * is the rest plus the account's activities, and a barcode is typed.
 */
export const NUTRITION_ON: boolean = true;
