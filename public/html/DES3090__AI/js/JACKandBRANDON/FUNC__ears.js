//ears (add listeners to events)
//-------------------------------------------------------
function EARS()
{
    window.addEventListener("resize",   resize_canvas);   
    window.addEventListener("click",    EAR__click);
    window.addEventListener("keyup",    EAR__keyUP);
    window.addEventListener("keydown",  EAR__keyDOWN);
    window.addEventListener('focus',    EAR__focus); 
}
    
async function EAR__focus()
{
    if(!ac)
    {
        ac = new (window.AudioContext || window.webkitAudioContext)(); 
        await load_audioFILE('bg_music', 'img/JACKandBRANDON/SOUND/PERILSOUNDTRACK.mp3');
    }

    //play_AUDIO('bg_music');
}

function resize_canvas()
{
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
}

function EAR__click(e)
{
    console.log(`{x:${e.clientX}, y:${e.clientY}}`);
}

function EAR__keyDOWN(e)
{

}

function EAR__keyUP(e)
{
    //track keys if we need for debugging
    //console.log(`${e.key}`)

    // UP
    //--------------------------------------------
    if(e.key == 'ArrowUp')
    {
        if(gameMODE == MODE.title)
        {
            play_AUDIO('menu_tick');
            if(title__cITEM > 0)
            {
                title__cITEM--;
            }else
            {
                title__cITEM = cursorLOC__title[title__cOPTION].length-1;
            }   
        }else if(gameMODE == MODE.game && gameSTATE == STATE.p1__betting && player_1__bet + 1 < player_1__stack)
        {
            player_1__bet += 1;
        }else if(gameSTATE == STATE.p1__playing)
        {
            if(cursor__LOC__curr__y == cursorLOC__menu02__y)
            {
                cursor__LOC__curr__y = cursorLOC__menu01__y;
            }else if(cursor__LOC__curr__y == cursorLOC__menu03__y && p1__hand.length > 2)
            {
                cursor__LOC__curr__y = cursorLOC__menu02__y;
            }
        }else if(gameSTATE == STATE.p2__betting && player_2__bet + 1 < player_2__stack)
        {
            player_2__bet += 1;
        }else if(gameSTATE == STATE.p2__playing)
        {
            if(cursor__LOC__curr__y == cursorLOC__menu02__y)
            {
                cursor__LOC__curr__y = cursorLOC__menu01__y;
            }else if(cursor__LOC__curr__y == cursorLOC__menu03__y && p2__hand.length > 2)
            {
                cursor__LOC__curr__y = cursorLOC__menu02__y;
            }
        }
    }

    // DOWN
    //--------------------------------------------
    if(e.key == 'ArrowDown')
    {
        if(gameMODE == MODE.title)
        {
            play_AUDIO('menu_tick');
            if(title__cITEM < cursorLOC__title[title__cOPTION].length-1)
            {
                title__cITEM++;
            }else
            {
                title__cITEM = 0;
            }   
        }
        else if(gameSTATE == STATE.p1__betting)
        {
            if(player_1__bet > 2)
            {
                player_1__bet -= 1;
            }
            
        }else if(gameSTATE == STATE.p1__playing)
        {
            if(cursor__LOC__curr__y == cursorLOC__menu01__y)
            {
                cursor__LOC__curr__y = cursorLOC__menu02__y;
            }else if(cursor__LOC__curr__y == cursorLOC__menu02__y && p1__hand.length > 2)
            {
                cursor__LOC__curr__y = cursorLOC__menu03__y;
            }
        }else if(gameSTATE == STATE.p2__betting)
        {
            if(player_2__bet > 2)
            {
                player_2__bet -= 1;
            }
            
        }else if(gameSTATE == STATE.p2__playing)
        {
            if(cursor__LOC__curr__y == cursorLOC__menu01__y)
            {
                cursor__LOC__curr__y = cursorLOC__menu02__y;
            }else if(cursor__LOC__curr__y == cursorLOC__menu02__y && p2__hand.length > 2)
            {
                cursor__LOC__curr__y = cursorLOC__menu03__y;
            }
            
        }
    }

    // ENTER
    //--------------------------------------------
    if(e.key == 'Enter')
    {
        if(gameMODE == MODE.title)
        {
            play_AUDIO('menu_tick');       
            if(title__cOPTION == 2)
            {
                gameMODE = MODE.game;
            }else 
            {
                title__cOPTION++;
                title__cITEM = 0;

            }
        }
        else if(gameSTATE == STATE.p1__betting)
        {
            gameSTATE = STATE.p2__betting;
        }else if(gameSTATE == STATE.p2__betting)
        {
            gameSTATE = STATE.initial_HANDS;
        }else if(gameSTATE == STATE.p1__playing)
        {
            //HIT
            if(cursor__LOC__curr__y == cursorLOC__menu01__y &&
            p1__hand.length == 2)
            {
                p1__hand.push(deck[0]);
                p1__hand__value += deck[0].value;
                deck.splice(0, 1);

                gameSTATE = STATE.p2__playing;
            }

            //DOUBLE DOWN
            if (cursor__LOC__curr__y == cursorLOC__menu03__y)
            {
                p1__hand.push(deck[0]);
                p1__hand__value += deck[0].value;
                deck.splice(0, 1);
                gameSTATE = STATE.p2__playing;
            }

            //STAND
            if(cursor__LOC__curr__y == cursorLOC__menu02__y)
            {
                gameSTATE = STATE.p2__playing;
            }
        }else if(gameSTATE == STATE.p2__playing)
        {
            if(cursor__LOC__curr__y == cursorLOC__menu02__y)
            {
                gameSTATE = STATE.checkWINNER;
            }
        
            if(cursor__LOC__curr__y == cursorLOC__menu01__y &&
            p2__hand.length == 2)
            {
                p2__hand.push(deck[0]);
                p2__hand.value += deck[0].value;
                deck.splice(0, 1);
            }

            if (cursor__LOC__curr__y == cursorLOC__menu03__y)
            {
                p2__hand.push(deck[0]);
                p2__hand__value += deck[0].value;
                deck.splice(0, 1);
            }
        }else if(gameSTATE == STATE.checkWINNER)
        {
            gameSTATE = STATE.p1__betting;
            game__RESET();
        }
    }

}