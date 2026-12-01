let database

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('pesaquest-workspaces', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('workspaces')
    request.onsuccess = () => {
      const connection = request.result
      connection.onversionchange = () => {
        connection.close()
        database = undefined
      }
      resolve(connection)
    }
    request.onerror = () => {
      database = undefined
      reject(request.error)
    }
  })
  return database
}

export async function deviceWorkspace(key, update) {
  const connection = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction('workspaces', update ? 'readwrite' : 'readonly')
    const store = transaction.objectStore('workspaces')
    const request = store.get(key)
    let workspace
    let failure
    request.onsuccess = () => {
      workspace = request.result ?? { data: null, queue: [], revision: 0 }
      if (!update) return
      try {
        const next = update(workspace)
        workspace = { ...next, revision: workspace.revision + 1 }
        store.put(workspace, key)
      } catch (error) {
        failure = error
        transaction.abort()
      }
    }
    transaction.oncomplete = () => resolve(workspace)
    transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Device storage is unavailable.'))
  })
}
