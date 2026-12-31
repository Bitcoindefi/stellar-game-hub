/*
 * Los textos de Panal en español e inglés. Los suma Stellar Game Hub, con la
 * misma licencia que el juego (GPL-3.0-or-later). El hub manda el idioma de su
 * página en ?lang=; sin eso, vale el del navegador.
 */
(function() {
	var asked = new URLSearchParams(window.location.search).get('lang') || navigator.language || 'en';
	var es = asked.toLowerCase().indexOf('es') === 0;

	var texts = es ? {
		play: '¡Jugar!',
		best: 'Tu mejor puntaje',
		over: 'Fin del juego',
		top: 'Tus mejores',
		again: 'Jugar de nuevo',
		paused: 'En pausa',
		pause: 'Pausar o seguir',
		restart: 'Empezar de nuevo',
		howTo: 'Cómo se juega',
		start: 'Apretá Enter para empezar',
		firstTouch: ['Tocá a la izquierda o derecha', 'para girar el panal'],
		firstKeys: ['Girá el panal con las flechas', 'izquierda y derecha'],
		score: 'Juntá 3 o más del mismo color',
		goal: 'Que ningún bloque se salga del borde gris de afuera.',
		turnTouch: 'Tocá el lado izquierdo o el derecho de la pantalla para girar el panal.',
		turnKeys: 'Girá el panal con las flechas izquierda y derecha. Con la flecha de abajo los bloques caen más rápido.',
		match: 'Juntá 3 o más bloques del mismo color para borrarlos y sumar puntos.',
		combo: 'Las líneas de color del borde muestran cuánto te queda para seguir el combo.',
		by: 'De',
		source: 'Código fuente'
	} : {
		play: 'Play!',
		best: 'Your best score',
		over: 'Game over',
		top: 'Your best',
		again: 'Play again',
		paused: 'Paused',
		pause: 'Pause or resume',
		restart: 'Start over',
		howTo: 'How to play',
		start: 'Press enter to start',
		firstTouch: ['Tap the screen\'s left and right', 'sides to rotate the hexagon'],
		firstKeys: ['Use the right and left arrow keys', 'to rotate the hexagon'],
		score: 'Match 3 or more blocks to score',
		goal: 'Keep every block inside the outer gray edge.',
		turnTouch: 'Tap the left or right side of the screen to rotate the hexagon.',
		turnKeys: 'Press the left and right arrow keys to rotate the hexagon. The down arrow makes blocks fall faster.',
		match: 'Get 3 or more blocks of the same color to touch: they clear and you score.',
		combo: 'The colored lines on the outer edge show how long you have to keep a combo going.',
		by: 'By',
		source: 'Source code'
	};

	texts.help = function(touch) {
		return "<div id='instructions_head'>" + texts.howTo + '</div><p>' + texts.goal + '</p><p>' +
			(touch ? texts.turnTouch : texts.turnKeys) + '</p><p>' + texts.match + '</p><p>' + texts.combo + '</p><hr>' +
			"<p id='afterhr'></p> " + texts.by + " <a href='http://loganengstrom.com' target='_blank'>Logan Engstrom</a> & " +
			"<a href='http://github.com/garrettdreyfus' target='_blank'>Garrett Finucane</a><br>" + texts.source +
			": <a href='https://github.com/Hextris/hextris' target='_blank'>github.com/Hextris/hextris</a> (GPL-3.0)";
	};
	window.HubTexts = texts;
	document.documentElement.lang = es ? 'es' : 'en';

	document.addEventListener('DOMContentLoaded', function() {
		var words = {
			HIGHSCORE: texts.best,
			highScoreInGameTextHeader: texts.best,
			gameOverBox: texts.over,
			highScoresTitle: texts.top,
			restart: texts.again
		};
		Object.keys(words).forEach(function(id) {
			document.getElementById(id).textContent = words[id];
		});
		document.getElementById('openSideBar').alt = texts.howTo;
		document.getElementById('pauseBtn').alt = texts.pause;
		document.getElementById('restartBtn').alt = texts.restart;
	});
})();
