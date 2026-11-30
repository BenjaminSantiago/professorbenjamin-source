/* imports */
// ----------------------------------------------->
import 'server-only'
import { PrismaClient } from '@prisma/client'
// ----------------------------------------------->

//global prisma client
const globalForPrisma = globalThis

//make prisma available 
export const prisma =
  globalForPrisma.prisma || new PrismaClient()

if (process.env.NODE_ENV !== 'production') 
{
  globalForPrisma.prisma = prisma
}
