import shallowEqual from '../shallow-equal'

describe( 'shallowEqual', () => {
    test( 'Compares plain objects and arrays by their first level', () => {
        const item = {}
        expect( shallowEqual( { a: 1, item }, { a: 1, item } ) ).toBe( true )
        expect( shallowEqual( [ 1, item ], [ 1, item ] ) ).toBe( true )
        expect( shallowEqual( Object.assign( Object.create( null ), { a: 1 } ), { a: 1 } ) ).toBe( true )
        expect( shallowEqual( { a: NaN }, { a: NaN } ) ).toBe( true )
        expect( shallowEqual( { a: {} }, { a: {} } ) ).toBe( false )
        expect( shallowEqual( [ 1 ], [ 1, 2 ] ) ).toBe( false )
    } )

    test( 'Different Dates, Maps, Sets and class instances are not equal', () => {
        // The value is hidden from Object.keys, without the #private syntax Node 10 lacks.
        class Box {
            constructor( value: number ) {
                Object.defineProperty( this, 'value', { value, enumerable: false } )
            }
        }

        expect( shallowEqual( new Date( 1 ), new Date( 2 ) ) ).toBe( false )
        expect( shallowEqual( new Map( [ [ 'a', 1 ] ] ), new Map() ) ).toBe( false )
        expect( shallowEqual( new Set( [ 1 ] ), new Set( [ 2 ] ) ) ).toBe( false )
        expect( shallowEqual( new Box( 1 ), new Box( 2 ) ) ).toBe( false )
    } )

    test( 'A missing key is not the same as an undefined one', () => {
        expect( shallowEqual( { a: undefined }, { b: 5 } ) ).toBe( false )
    } )

    test( 'An array and an object are not equal', () => {
        expect( shallowEqual( [ 1 ], { 0: 1 } ) ).toBe( false )
        expect( shallowEqual( { 0: 1 }, [ 1 ] ) ).toBe( false )
        expect( shallowEqual( [], {} ) ).toBe( false )
    } )
} )
