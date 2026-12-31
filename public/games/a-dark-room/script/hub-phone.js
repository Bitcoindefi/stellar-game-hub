/*
 * A Dark Room en pantallas angostas. Lo suma Stellar Game Hub, con la misma
 * licencia que el juego (MPL-2.0). La forma está en css/hub-phone.css; acá va
 * lo que hay que medir: el ancho de cada panel y dónde quedan los depósitos.
 */
var HubPhone = {

	/** El mismo corte que css/hub-phone.css. */
	on: function() {
		return window.matchMedia('(max-width: 939px)').matches;
	},

	/** El ancho de un panel: 700 en una compu, como el original. */
	page: function() {
		return $('#wrapper').width();
	},

	init: function() {
		var sizes = new ResizeObserver(HubPhone.layout);
		var watch = function() {
			$('#header, .location, #storesContainer').each(function() {
				sizes.observe(this);
			});
		};
		new MutationObserver(watch).observe(document.getElementById('outerSlider'), {childList: true, subtree: true});
		watch();
		// El camino, el mapa y el espacio se pasan corriendo #outerSlider: ahí también cambia el alto.
		new MutationObserver(HubPhone.layout).observe(document.getElementById('outerSlider'), {attributes: true, attributeFilter: ['style']});

		// Un encuentro se abre arriba de todo: si la página estaba más abajo, no se vería.
		new MutationObserver(function(changes) {
			var opened = changes.some(function(change) {
				return $(change.addedNodes).is('.eventPanel');
			});
			if (opened && HubPhone.on()) window.scrollTo(0, 0);
		}).observe(document.getElementById('wrapper'), {childList: true});

		$(window).on('resize', HubPhone.resize);
		HubPhone.steer();
	},

	/** Los depósitos, debajo del panel que se mira; y el alto justo de la página. */
	layout: function() {
		var module = Engine.activeModule;
		var panel = module && module.panel && module.panel[0];
		if (!HubPhone.on() || !panel) return;
		if (!$.contains(document.getElementById('locationSlider'), panel)) {
			// En el mapa y en el espacio manda el alto de su propio panel.
			document.documentElement.style.setProperty('--main-height', '0px');
			return;
		}
		var stores = document.getElementById('storesContainer');
		var top = panel.offsetHeight + 26;
		var height = document.getElementById('locationSlider').offsetTop + top + (stores ? stores.offsetHeight : 0) + 10;
		document.documentElement.style.setProperty('--stores-top', top + 'px');
		document.documentElement.style.setProperty('--main-height', height + 'px');
	},

	/** Deja al jugador en el centro de la parte del mapa que se ve. */
	follow: function(map) {
		if (!HubPhone.on()) return;
		var cell = HubPhone.cell(map);
		map.scrollLeft = (World.curPos[0] + 0.5) * cell.x - map.clientWidth / 2;
		map.scrollTop = (World.curPos[1] + 0.5) * cell.y - map.clientHeight / 2;
	},

	/** Lo que mide un paso en el mapa. */
	cell: function(map) {
		var steps = World.RADIUS * 2 + 1;
		return {x: map.scrollWidth / steps, y: map.scrollHeight / steps};
	},

	/** Dónde está el jugador en la página, para saber hacia qué lado tocaron. */
	player: function(map) {
		var box = map.getBoundingClientRect();
		var cell = HubPhone.cell(map);
		return {
			x: box.left + window.pageXOffset + (World.curPos[0] + 0.5) * cell.x - map.scrollLeft,
			y: box.top + window.pageYOffset + (World.curPos[1] + 0.5) * cell.y - map.scrollTop
		};
	},

	/** Al girar el teléfono cambia el ancho del panel, y con él dónde va cada uno. */
	resize: function() {
		var module = Engine.activeModule;
		if (!module) return;
		var page = HubPhone.page();
		var index = $('.location').index(module.panel);
		Engine.updateSlider();
		Engine.updateOuterSlider();
		if (module == World) {
			$('#outerSlider').css('left', -page + 'px');
			HubPhone.follow(document.getElementById('map'));
		} else if (module != Space) {
			$('#locationSlider').css('left', -(index * page) + 'px');
			$('#storesContainer').css('right', -(index * page) + 'px');
		}
		HubPhone.layout();
	},

	/** En el espacio la nave va hacia el dedo: el original sólo tiene teclado. */
	steer: function() {
		var steering = false;
		var aim = function(e) {
			if (e.pointerType == 'mouse' || !steering || Engine.activeModule != Space) return;
			var box = Space.panel[0].getBoundingClientRect();
			var dx = e.clientX - box.left - Space.shipX;
			var dy = e.clientY - box.top - Space.shipY;
			Space.left = dx < -6;
			Space.right = dx > 6;
			Space.up = dy < -6;
			Space.down = dy > 6;
		};
		var stop = function() {
			if (!steering) return;
			steering = false;
			Space.left = Space.right = Space.up = Space.down = false;
		};
		window.addEventListener('pointerdown', function(e) {
			steering = Engine.activeModule == Space;
			aim(e);
		});
		window.addEventListener('pointermove', aim);
		window.addEventListener('pointerup', stop);
		window.addEventListener('pointercancel', stop);
	}
};
