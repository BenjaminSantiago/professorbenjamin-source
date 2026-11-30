'use client'

export default function Global__ERROR({ error, reset })
{
    return (
        <main className = "page-shell error-page">
            <h1>Something went wrong</h1>
            <p>{error?.digest ? `Error reference: ${error.digest}` : 'The page could not be displayed.'}</p>
            <button type = "button" onClick = {reset}>Try again</button>
        </main>
    )
}
