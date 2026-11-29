( () => {
	const $ = ( id ) => document.getElementById( id );
	const form = $( "feed-form" ), address = $( "feed-address" ), status = $( "feed-status" );
	let current = null;

	const post = async ( path, body ) => {
		const response = await fetch( path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify( body ) } );
		const answer = await response.json().catch( () => ( { error: "The server answered with something that isn't JSON." } ) );
		if ( !response.ok ) throw new Error( answer.error || "Request failed (" + response.status + ")" );
		return answer;
	};

	const say = ( text, kind = "" ) => {
		status.hidden = !text;
		status.textContent = text;
		status.className = "notice " + kind;
	};

	const el = ( tag, text = "", className = "" ) => {
		const node = document.createElement( tag );
		node.textContent = text;
		if ( className ) node.className = className;
		return node;
	};

	const busy = ( on ) => document.querySelectorAll( "#feed-demo button" ).forEach( ( button ) => ( button.disabled = on ) );

	const link = ( text, href, className = "" ) => Object.assign( el( "a", text, className ), { href, target: "_blank", rel: "noopener noreferrer" } );

	const length = ( seconds ) => {
		const hours = Math.floor( seconds / 3600 ), minutes = Math.floor( ( seconds % 3600 ) / 60 );
		return hours ? hours + " h " + minutes + " min" : minutes ? minutes + " min" : seconds + " s";
	};

	const size = ( bytes ) => ( bytes >= 1048576 ? ( bytes / 1048576 ).toFixed( 1 ) + " MB" : bytes >= 1024 ? Math.round( bytes / 1024 ) + " KB" : bytes + " bytes" );

	function itemRow( item ) {
		const row = el( "li", "", "item" ), main = el( "div", "", "main" );
		if ( item.image ) {
			const picture = Object.assign( el( "img", "", "thumb" ), { src: item.image, alt: "", loading: "lazy", referrerPolicy: "no-referrer" } );
			picture.addEventListener( "error", () => picture.remove() );
			row.append( picture );
		}
		main.append( item.link ? link( item.title || item.link, item.link ) : el( "strong", item.title || "(untitled)" ) );
		const when = item.published ? new Date( item.published ).toLocaleString() : "";
		const about = [ when, item.authors.join( ", " ), item.durationSeconds ? length( item.durationSeconds ) : "" ].filter( Boolean ).join( " · " );
		if ( about ) main.append( el( "small", about ) );
		if ( item.summary ) main.append( el( "small", item.summary ) );

		const extras = el( "div", "", "extras" );
		item.categories.forEach( ( category ) => extras.append( el( "span", category, "pill" ) ) );
		item.enclosures.forEach( ( file ) => extras.append( link( [ file.type || "file", file.length ? size( file.length ) : "" ].filter( Boolean ).join( " · " ), file.url, "pill file" ) ) );
		if ( item.commentsUrl ) extras.append( link( "Comments", item.commentsUrl ) );
		if ( extras.childElementCount ) main.append( extras );

		if ( item.contentHtml ) {
			const more = el( "details" ), body = el( "div", "", "body" );
			// The server has already sanitized this (FeedDigest); links are sent to a new tab
			body.innerHTML = item.contentHtml;
			body.querySelectorAll( "a" ).forEach( ( anchor ) => Object.assign( anchor, { target: "_blank", rel: "noopener noreferrer" } ) );
			body.querySelectorAll( "img" ).forEach( ( image ) => Object.assign( image, { loading: "lazy", referrerPolicy: "no-referrer" } ) );
			more.append( el( "summary", "Full text" ), body );
			main.append( more );
		}
		row.append( main );
		return row;
	}

	async function find() {
		const asked = address.value.trim();
		$( "feed-found" ).hidden = $( "feed-read" ).hidden = true;
		say( "Looking for feeds…" );
		busy( true );
		try {
			const { feeds } = await post( "demos/feeds/find", { address: asked } );
			if ( !feeds.length ) return say( "No feeds found behind that address.", "warn" );
			say( "" );
			const list = $( "feed-list" );
			list.replaceChildren( ...feeds.map( ( feed ) => {
				const row = el( "li" ), main = el( "div", "", "main" ), open = el( "button", "Read", "quiet" );
				main.append( el( "strong", feed.title || feed.url ), el( "small", feed.url ) );
				open.type = "button";
				open.addEventListener( "click", () => read( { address: feed.url } ) );
				row.append( main, el( "span", feed.type, "pill" ), el( "span", feed.source, "pill" ), open );
				return row;
			} ) );
			$( "feed-found" ).hidden = false;
			if ( feeds.length === 1 ) await read( { address: feeds[ 0 ].url } );
		} catch ( error ) {
			say( error.message, "bad" );
		} finally {
			busy( false );
		}
	}

	async function read( request ) {
		busy( true );
		try {
			const result = await post( "demos/feeds/read", request );
			const fetched = $( "feed-fetch" );
			if ( result.notModified ) {
				fetched.textContent = "304 Not modified";
				fetched.className = "pill ok";
				return;
			}
			fetched.textContent = String( result.status );
			fetched.className = "pill " + ( result.status === 200 ? "ok" : "bad" );
			current = { address: request.address, etag: result.etag, lastModified: result.lastModified };
			const feed = result.feed, items = feed.items || [];
			$( "feed-title" ).textContent = feed.title || request.address;
			$( "feed-type" ).textContent = feed.type || "no feed";
			const validators = result.etag || result.lastModified ? "The server sent validators, so Fetch again can be conditional." : "The server sent no ETag or Last-Modified, so every fetch is a full one.";
			$( "feed-about" ).textContent = [ feed.description, feed.pollMinutes ? "Asks to be polled every " + feed.pollMinutes + " minutes." : "", validators ].filter( Boolean ).join( " " );
			$( "feed-items" ).replaceChildren( ...items.map( itemRow ) );
			$( "feed-read" ).hidden = false;
		} catch ( error ) {
			say( error.message, "bad" );
		} finally {
			busy( false );
		}
	}

	form.addEventListener( "submit", ( event ) => {
		event.preventDefault();
		find();
	} );
	$( "feed-examples" ).addEventListener( "click", ( event ) => {
		if ( event.target.tagName !== "BUTTON" ) return;
		address.value = event.target.textContent;
		find();
	} );
	$( "feed-again" ).addEventListener( "click", () => current && read( current ) );
} )();
