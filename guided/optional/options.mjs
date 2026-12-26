// Older local workspaces had independent course and algebra switches.
// Only read those keys during migration. Entitlements live in the ledger.
export function readOptions(saved){
    return {enabled:typeof saved?.enabled==='boolean'?saved.enabled:
        saved?.courses===true||saved?.algebra===true};
}
