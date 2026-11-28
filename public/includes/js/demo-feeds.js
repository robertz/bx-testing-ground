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
			$( "feed-items" ).replaceChildren( ...items.map( ( item ) => {
				const row = el( "li" ), main = el( "div", "", "main" );
				const title = item.link ? el( "a", item.title || item.link ) : el( "strong", item.title || "(untitled)" );
				if ( item.link ) Object.assign( title, { href: item.link, target: "_blank", rel: "noopener noreferrer" } );
				const when = item.published ? new Date( item.published ).toLocaleString() : "";
				main.append( title, el( "small", [ when, item.authors.join( ", " ) ].filter( Boolean ).join( " · " ) ), el( "small", item.summary ) );
				row.append( main );
				return row;
			} ) );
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
