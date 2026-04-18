import { openDB } from 'idb';

const DB_NAME = 'numbattle_db';
const DB_VERSION = 1;

let localTabId = sessionStorage.getItem('nb_tab_id');
if (!localTabId) {
    localTabId = 'tab_' + Math.random().toString(36).slice(2, 9);
    sessionStorage.setItem('nb_tab_id', localTabId);
}

export const getTabId = () => localTabId;

const initDB = async () => {
    return openDB(DB_NAME, DB_VERSION, {
        upgrade(db) {
            if (!db.objectStoreNames.contains('game_state')) {
                db.createObjectStore('game_state');
            }
            if (!db.objectStoreNames.contains('users_cache')) {
                db.createObjectStore('users_cache');
            }
            if (!db.objectStoreNames.contains('player_data')) {
                db.createObjectStore('player_data');
            }
        },
    });
};

const dbPromise = initDB();

// Core local wrappers bound to the tab id
export async function getLocalItem(key) {
    const db = await dbPromise;
    return await db.get('game_state', `${localTabId}_${key}`);
}

export async function setLocalItem(key, val) {
    const db = await dbPromise;
    await db.put('game_state', val, `${localTabId}_${key}`);
}

export async function removeLocalItem(key) {
    const db = await dbPromise;
    await db.delete('game_state', `${localTabId}_${key}`);
}

// Migration logic to be called once on root mount
let migrationRan = false;
export async function migrateFromLocalStorage() {
    if (migrationRan) return;
    migrationRan = true;
    const keysToMigrate = ['numbattle_auth', 'numbattle_session', 'numbattle_last_game'];
    for (const key of keysToMigrate) {
        const val = localStorage.getItem(key);
        if (val !== null) {
            await setLocalItem(key, val);
            localStorage.removeItem(key);
        }
    }
}
