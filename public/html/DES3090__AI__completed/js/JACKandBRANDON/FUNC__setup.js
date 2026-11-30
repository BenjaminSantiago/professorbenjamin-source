//random junk that needs to happen during
//the game's initialization
function setup()
{
    //load sounds
    load_audioFILE('menu_tick', 'audio/JACKandBRANDON/sfx/SCROLLINGTHROUGHMENU.mp3');
    load_audioFILE('menu_confirm', 'audio/JACKandBRANDON/sfx/INPUTFEEDBACK.mp3');
    load_audioFILE('cant_select', 'audio/JACKandBRANDON/sfx/CANTSELECT.mp3');
    load_audioFILE('bet_adjust', 'audio/JACKandBRANDON/sfx/INPUTTFORBETTINGAMOUNT.mp3');
    load_audioFILE('card_placed', 'audio/JACKandBRANDON/sfx/CARDISPLACED.mp3');
    load_audioFILE('new_round', 'audio/JACKandBRANDON/sfx/NEWROUNDBEGINS.mp3');
    load_audioFILE('player_busts', 'audio/JACKandBRANDON/sfx/PLAYERBUSTS.mp3');
    load_audioFILE('devil_laughs', 'audio/JACKandBRANDON/sfx/DEVILLAUGHS.mp3');
    load_audioFILE('got_17', 'audio/JACKandBRANDON/sfx/17.mp3');
    load_audioFILE('previous_cards_disappear', 'audio/JACKandBRANDON/sfx/PREVIOUSCARDSDISSAPEAR.mp3');

    //create array of deck images, and then put them into a base deck
    for(let i = 0; i < 4; i++)
    {
        let suite_letter;
        if(i == 0){ suite_letter = 'S'; }
        if(i == 1){ suite_letter = 'C'; }
        if(i == 2){ suite_letter = 'D'; }
        if(i == 3){ suite_letter = 'H'; }

        for(let s = 0; s < 13; s++)
        {
            //put images into array
            deck_img.push(new Image());
            if(s + 2 <= 10)
            {
                deck_img[(i*13)+s].src = `img/JACKandBRANDON/cardFRONT/${s+2}o${suite_letter}.png`;
            }

            if(s + 2 == 11)
            {
                deck_img[(i*13)+s].src = `img/JACKandBRANDON/cardFRONT/Ao${suite_letter}.png`;
            }

            if(s + 2 == 12)
            {
                deck_img[(i*13)+s].src = `img/JACKandBRANDON/cardFRONT/Jo${suite_letter}.png`;
            }

            if(s + 2 == 13)
            {
                deck_img[(i*13)+s].src = `img/JACKandBRANDON/cardFRONT/Qo${suite_letter}.png`;
            }

            if(s + 2 == 14)
            {
                deck_img[(i*13)+s].src = `img/JACKandBRANDON/cardFRONT/Ko${suite_letter}.png`;
            }
            
            //assign images + values to card objects
            deck.push(new card(0, 0, deck_img[(i*13)+s]));

            if(suite_letter == 'S'){ deck[i].suite = "spades"; }
            if(suite_letter == 'C'){ deck[i].suite = "clubs"; }
            if(suite_letter == 'D'){ deck[i].suite = "diamonds"; }
            if(suite_letter == 'H'){ deck[i].suite = "hearts"; }

            //assign values to cards
            //numbers are just their numeric values
            if(s + 2 <= 10)
            {
                deck[(i*13)+s].value = s + 2;
            }

            //aces are 1
            if(s + 2 == 11)
            {
                deck[(i*13)+s].value = 1;
            }

            //face cards are negative 1
            if(s + 2 >= 12 && s + 2 <= 14)
            {
                deck[(i*13)+s].value = -1;
            }
        }
    }    
}

//when the game starts, 
//account for things that need
//to know canvas.width & canvas.height
function initial_locations()
{
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;

    for(let i = 0; i < 52; i++)
    {
        deck[i].x = DECK__spawn__x;
        deck[i].y = DECK__spawn__y;  
    }
}
