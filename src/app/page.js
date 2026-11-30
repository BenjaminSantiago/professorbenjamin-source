import fs from "fs/promises";
import path from "path";
import matter from "gray-matter";
import HomeClient from "./HomeClient";
import { getGeneralEntries } from '@/lib/getGeneralEntries';


async function getSemesterData()
{
    //get path to class folders
    const contentDir = path.join(process.cwd(), "content");

    //where the info will go
    const offerings = [];

    //get names from content dir
    const classCodes = await fs.readdir(contentDir);

    //loop through folders
    for (const classCode of classCodes)
    {
        const classPath = path.join(contentDir, classCode);
        const classStat = await fs.stat(classPath).catch(() => null);

        //make sure we're dealing with an actual directory
        if (!classStat || !classStat.isDirectory()) continue;

        const semesterDirs = await fs.readdir(classPath);

        for (const semesterDir of semesterDirs)
        {
            const semesterPath = path.join(classPath, semesterDir);
            const semStat = await fs.stat(semesterPath).catch(() => null);

            if(!semStat || !semStat.isDirectory()) continue;

            const metaPath = path.join(semesterPath, "_class.md");
            const metaStat = await fs.stat(metaPath).catch(() => null);

            if(!metaStat) continue;

            const raw = await fs.readFile(metaPath, "utf-8");
            const { data } = matter(raw);

            if(data.visible != "yes" && data.visible !== true) continue; 

            const match = semesterDir.match(/^([A-Z]+)(\d{4})$/i);
            if(!match) continue;

            offerings.push({
                code    : classCode,
                title   : data.title || "",
                days    : data.days || "",
                time    : data.time || "",
                room    : data.room || "",
                season  : match[1].toUpperCase(),
                year    : Number(match[2]),
                semester: semesterDir,
            });
        }
    }

    return offerings;
}

export default async function Home()
{
    const generalEntries = await getGeneralEntries();
    const offerings = await getSemesterData();
    return <HomeClient
    offerings = {offerings}
    generalEntries={generalEntries}
    />;

}
