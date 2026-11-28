import { createPasskey, signWithPasskey, passkeysSupported } from "./passkeys.js";

const $ = ( id ) => document.getElementById( id );
const status = $( "passkey-status" ), result = $( "passkey-result" );

const call = async ( path, body ) => {
	const response = await fetch( path, body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify( body ) } );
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

const yesNo = ( value ) => ( value ? "yes" : "no" );

function show( facts ) {
	result.replaceChildren( ...Object.entries( facts ).flatMap( ( [ label, value ] ) => [ el( "dt", label ), el( "dd", String( value ) ) ] ) );
	result.hidden = false;
}

async function list() {
	const { passkeys } = await call( "demos/passkeys/list" );
	const rows = passkeys.map( ( passkey ) => {
		const row = el( "li" ), main = el( "div", "", "main" ), remove = el( "button", "Remove", "quiet" );
		main.append(
			el( "strong", passkey.person + " · " + passkey.name ),
			el( "small", "Created " + passkey.createdAt + ( passkey.lastUsedAt ? " · last used " + passkey.lastUsedAt : " · never used" ) + " · sign count " + passkey.signCount )
		);
		remove.type = "button";
		remove.addEventListener( "click", async () => {
			await call( "demos/passkeys/remove", { credentialId: passkey.credentialId } );
			say( "Removed from the server. The passkey itself stays on your device until you delete it there.", "warn" );
			list();
		} );
		row.append( main, remove );
		return row;
	} );
	$( "passkey-list" ).replaceChildren( ...( rows.length ? rows : [ el( "li", "None yet.", "muted" ) ] ) );
}

async function attempt( work ) {
	result.hidden = true;
	try {
		await work();
	} catch ( error ) {
		say( error.message, "bad" );
	}
	list();
}

$( "passkey-create" ).addEventListener( "submit", ( event ) => {
	event.preventDefault();
	attempt( async () => {
		const options = await call( "demos/passkeys/register/options", { name: $( "passkey-name" ).value } );
		say( "Waiting for your browser…" );
		const registration = await createPasskey( options );
		if ( !registration ) return say( "Cancelled. Nothing was saved.", "warn" );
		const saved = await call( "demos/passkeys/register", registration );
		say( "Passkey saved for " + saved.person + ". Now sign in with it.", "ok" );
		show( { "Saved as": saved.name, "Can be synced": yesNo( saved.backupEligible ), "Is synced": yesNo( saved.backedUp ) } );
	} );
} );

$( "passkey-signin" ).addEventListener( "click", () =>
	attempt( async () => {
		const options = await call( "demos/passkeys/signin/options", {} );
		say( "Waiting for your browser…" );
		const assertion = await signWithPasskey( options );
		if ( !assertion ) return say( "Cancelled.", "warn" );
		const who = await call( "demos/passkeys/signin", assertion );
		say( "Signed in as " + who.person + ".", "ok" );
		show( { Passkey: who.name, "Checked a PIN or biometric": yesNo( who.userVerified ), "Is synced": yesNo( who.backedUp ), "Sign count": who.signCount } );
	} )
);

const host = $( "passkey-host" );
if ( !passkeysSupported() ) {
	host.textContent = "This browser doesn't support passkeys.";
	host.hidden = false;
} else if ( location.hostname !== "localhost" ) {
	const here = new URL( location.href );
	here.hostname = "localhost";
	const link = el( "a", here.href );
	link.href = here.href;
	host.append( "Passkeys here are bound to localhost, and this page was opened on " + location.hostname + ". Open it at ", link, " instead." );
	host.hidden = false;
}

list();
