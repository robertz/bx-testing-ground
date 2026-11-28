( function(){
	const examples = [
		{
			name      : "Add a book",
			query     : "mutation( $book: BookInput! ) {\n\taddBook( input: $book ) {\n\t\tid name isbn status\n\t\tauthor { name }\n\t\tlink\n\t}\n}",
			variables : { book : { name : "The Dispossessed", isbn : "978-0-06-051275-5", pages : 387, authorId : 1, reviews : [ { rating : 5, text : "Still thinking about it." } ] } }
		},
		{
			name  : "List the shelf",
			query : "{\n\tbooks {\n\t\tid name status pages addedAt\n\t\taverageRating\n\t\thoursToRead\n\t\tauthor { name }\n\t\treviews { rating text }\n\t}\n}"
		},
		{
			name  : "One book, field arguments",
			query : "{\n\tbook( id: 1 ) {\n\t\tname\n\t\thoursToRead\n\t\tfast: hoursToRead( pagesPerHour: 80 )\n\t}\n}"
		},
		{
			name  : "Filter by status",
			query : "{\n\tbooks( status: READING, limit: 5 ) { name status }\n}"
		},
		{
			name      : "Partial update",
			query     : "mutation( $c: BookChangesInput! ) {\n\tupdateBook( id: 1, changes: $c ) { name pages status }\n}",
			variables : { c : { status : "FINISHED", pages : null } }
		},
		{
			name  : "Review a book",
			query : "mutation {\n\treview( id: 1, review: { rating: 4, text: \"Worth it.\" } ) {\n\t\tname averageRating\n\t\treviews { rating text }\n\t}\n}"
		},
		{
			name  : "Search (union)",
			query : "{\n\tsearch( text: \"he\" ) {\n\t\t__typename\n\t\t... on Book { name pages }\n\t\t... on Author { id name }\n\t}\n}"
		},
		{
			name  : "Everything (interface)",
			query : "{\n\teverything { __typename name }\n}"
		},
		{
			name  : "Stats and note (admin)",
			admin : true,
			query : "{\n\tstats { books authors authorLookups asOf }\n\tbook( id: 1 ) { name note }\n}"
		},
		{
			name  : "Remove a book (admin)",
			admin : true,
			query : "mutation {\n\tremoveBook( id: 25 )\n}"
		},
		{
			name  : "Authors and their books",
			query : "{\n\tauthors {\n\t\tid name\n\t\tbooks { name status }\n\t}\n}"
		},
		{
			name      : "Save an author",
			query     : "mutation( $author: AuthorInput! ) {\n\tsaveAuthor( input: $author ) { id name }\n}",
			variables : { author : { name : "Ted Chiang" } }
		},
		{
			name  : "Remove an author (admin)",
			admin : true,
			query : "mutation {\n\tremoveAuthor( id: 2 )\n}"
		},
		{
			name  : "What it cost (admin)",
			admin : true,
			query : "{\n\tbook( id: 4 ) { name paid }\n\tauthor( id: 2 ) { name spent }\n}"
		},
		{
			name          : "Pick an operation",
			operationName : "Reading",
			query         : "query Reading {\n\tbooks( status: READING ) { name }\n}\n\nquery Wanted {\n\tbooks( status: WANT ) { name }\n}"
		},
		{
			name  : "Error: bad rating",
			query : "mutation {\n\treview( id: 1, review: { rating: 9 } ) { name }\n}"
		},
		{
			name  : "Error: bad ISBN",
			query : "mutation {\n\taddBook( input: { name: \"X\", isbn: \"12345\", authorId: 1 } ) { id }\n}"
		},
		{
			name  : "Error: masked",
			query : "{\n\tbook( id: 1 ) {\n\t\tname\n\t\thoursToRead( pagesPerHour: 0 )\n\t}\n}"
		},
		{
			name  : "Refused: too deep",
			query : "{\n\tauthors { books { author { books { author { books { name } } } } } }\n}"
		},
		{
			name  : "Refused: introspection",
			query : "{\n\t__schema { types { name } }\n}"
		}
	];

	const root      = document.getElementById( "graphql-console" );
	const endpoint  = new URL( root.dataset.endpoint, document.baseURI ).href;
	const query     = document.getElementById( "gql-query" );
	const variables = document.getElementById( "gql-variables" );
	const operation = document.getElementById( "gql-operation" );
	const admin     = document.getElementById( "gql-admin" );
	const response  = document.getElementById( "gql-response" );
	const status    = document.getElementById( "gql-status" );
	const list      = document.getElementById( "gql-examples" );

	function load( example ){
		query.value     = example.query;
		variables.value = example.variables ? JSON.stringify( example.variables, null, 2 ) : "";
		operation.value = example.operationName || "";
		admin.checked   = !!example.admin;
	}

	async function run(){
		let parsed = {};
		if( variables.value.trim() ){
			try {
				parsed = JSON.parse( variables.value );
			} catch( error ){
				status.textContent   = "Not sent";
				response.textContent = "Variables aren't valid JSON: " + error.message;
				return;
			}
		}
		const headers = { "Content-Type" : "application/json" };
		if( admin.checked ){
			headers[ "X-Roles" ] = "admin";
		}
		const body = { query : query.value, variables : parsed };
		if( operation.value.trim() ){
			body.operationName = operation.value.trim();
		}
		status.textContent = "Running…";
		const started = performance.now();
		try {
			const reply = await fetch( endpoint, { method : "POST", headers : headers, body : JSON.stringify( body ) } );
			const text  = await reply.text();
			const took  = Math.round( performance.now() - started );
			let shown   = text;
			let errors  = 0;
			try {
				const json = JSON.parse( text );
				shown  = JSON.stringify( json, null, 2 );
				errors = ( json.errors || [] ).length;
			} catch( error ){}
			response.textContent = shown;
			status.textContent   = "HTTP " + reply.status + " · " + took + " ms" + ( errors ? " · " + errors + ( errors == 1 ? " error" : " errors" ) : "" );
		} catch( error ){
			status.textContent   = "Failed";
			response.textContent = "Request failed: " + error.message;
		}
	}

	examples.forEach( ( example ) => {
		const button = document.createElement( "button" );
		button.type        = "button";
		button.className   = "list-group-item list-group-item-action";
		button.textContent = example.name;
		button.addEventListener( "click", () => load( example ) );
		list.appendChild( button );
	} );

	document.getElementById( "gql-run" ).addEventListener( "click", run );
	[ query, variables, operation ].forEach( ( field ) => field.addEventListener( "keydown", ( event ) => {
		if( ( event.metaKey || event.ctrlKey ) && event.key == "Enter" ){
			event.preventDefault();
			run();
		}
	} ) );

	load( examples[ 0 ] );
} )();
