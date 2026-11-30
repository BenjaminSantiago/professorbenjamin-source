import Link from 'next/link'
import { redirect } from 'next/navigation'
import { require__ADMINsession } from '@/lib/authServer'
import TeacherAdminPage from '@/components/admin/TeacherAdminPage'

export default async function DungeonSoundLabPage() {
    if(!await require__ADMINsession()) redirect('/teacher?next=/teacher/dungeon/sound-lab')
    return <TeacherAdminPage title="Dungeon Sound Lab">
        <p><Link href="/teacher/dungeon">Back to Dungeon Lab</Link></p>
        <iframe className="theme-canvas-embed" title="Dungeon sound editor" src="/api/dungeon/assets/sound-lab/index.html" style={{ width: '100%', minHeight: '1250px', border: 0 }} />
    </TeacherAdminPage>
}
