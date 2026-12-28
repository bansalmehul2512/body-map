// Runs on the signed-out page: the history kept here belonged to a sign-in that is over.
try { localStorage.removeItem('body-map'); } catch { /* storage is switched off */ }
