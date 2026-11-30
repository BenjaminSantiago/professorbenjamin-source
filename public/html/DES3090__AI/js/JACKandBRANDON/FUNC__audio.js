// AUDIO STUFF
//------------------------------------------------------------------------------>
async function load_audioFILE(name, url)
{
    try
    {
        const response     = await fetch(url);
        const array_buffer = await response.arrayBuffer();
        if(!ac)
        {
            ac = new (window.AudioContext || window.webkitAudioContext)(); 
        }    

        ab[name] = await ac.decodeAudioData(array_buffer);
    } catch (err)
    {
        console.error(`can't fetch or decode audio --> ${err.message}`);
    }
}

function play_AUDIO(name)
{
    const buffer = ab[name];
    if(!ab)
    {
        console.error("audio buffer not yet loaded!");
        return
    }

    const source = ac.createBufferSource();
    source.buffer = buffer;
    source.connect(ac.destination);
    source.start();
}
//------------------------------------------------------------------------------>

   