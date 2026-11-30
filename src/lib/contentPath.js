import 'server-only'
import path from 'node:path'
import { resolve__CONTENTpath } from './contentPathCore.mjs'

const content_root = path.join(process.cwd(), 'content')

export function get__CONTENTpath(...segments)
{
    return resolve__CONTENTpath(content_root, ...segments)
}
