//shuffle array --> (FISHER-YATES SHUFFLE)
//https://bost.ocks.org/mike/shuffle/
//---------------------------------------------------
function shuffle(array)
{
    let m = array.length, t, i;
    //while there are things to shuffle
    while(m)
    {
        //random element from smaller array
        i = Math.floor(Math.random() * m--);
        //last element #
        t = array[m];
        
        //swap elements
        array[m] = array[i];
        array[i] = t;
    }

    return array;
}
//---------------------------------------------------

function draw__HANDS()
{
    for(let i = 0; i < p1__hand.length; i++)
    {
        if(!p1__hand[i].flipCOMPLETE)
        {
            p1__hand[i].move(cardLOC__p1__x[i], cardLOC__p1__y[i], () => {p1__hand[i].flip()});
        }

        p1__hand[i].draw();    
    } 

    for(let i = 0; i < p2__hand.length; i++)
    {
        if(!p2__hand[i].flipCOMPLETE)
        {
            p2__hand[i].move(cardLOC__p2__x[i], cardLOC__p2__y[i], () => {p2__hand[i].flip()});
        }

        p2__hand[i].draw();    
    } 
}

function game__RESET()
{
    for(let i = 0; i < p1__hand.length; i++)
    {
        
        deck.push(p1__hand[i]);
    }

    for(let i = 0; i < p2__hand.length; i++)
    {
        deck.push(p2__hand[i]);
    }

    for(let i = 0; i < deck.length; i++)
    {
        deck[i].SHOWING = false;
        deck[i].flipCOMPLETE = false;
        deck[i].x = canvas.width/2;
        deck[i].y = canvas.height;
    }

    console.log(deck.length);
    p1__hand = [];
    p2__hand = [];
    p1__hand__value = 0;
    p2__hand__value = 0;
    shuffle(deck);
}