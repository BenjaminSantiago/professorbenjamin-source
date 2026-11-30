import Link from 'next/link'

export default function Not__FOUND()
{
    return (
        <main className = "page-shell error-page">
            <h1>Page not found</h1>
            <p>The requested page does not exist.</p>
            <Link href = "/">Return home</Link>
        </main>
    )
}
