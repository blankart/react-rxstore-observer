import * as React from 'react'
import { createRxStore } from 'rxstore-observer'
import createStoreHooks from '../create-store-hooks'
import createConnector from '../create-connector'
import { act, render } from '@testing-library/react'

interface State {
    items: Record<string, { name: string }>
    count: number
    date: Date
    map: Map<string, number>
}

type Action =
    { type: 'COUNT', payload: number } |
    { type: 'DATE', payload: Date } |
    { type: 'MAP', payload: Map<string, number> } |
    { type: 'REMOVE', payload: string }

const initialState: State = {
    items: { a: { name: 'A' }, b: { name: 'B' } },
    count: 0,
    date: new Date( 0 ),
    map: new Map(),
}

const reducer = ( state: State = initialState, action: Action ): State => {
    switch ( action.type ) {
    case 'COUNT': return { ...state, count: action.payload }
    case 'DATE': return { ...state, date: action.payload }
    case 'MAP': return { ...state, map: action.payload }
    case 'REMOVE': {
        const items = { ...state.items }
        delete items[ action.payload ]
        return { ...state, items }
    }
    default: return state
    }
}

const setup = () => {
    const store = createRxStore( reducer )
    const [ useSelector ] = createStoreHooks( store )
    return { store, useSelector, connect: createConnector( store ) }
}

class ErrorBoundary extends React.Component<unknown, { message: string }> {
    state = { message: '' }
    static getDerivedStateFromError( error: Error ) {
        return { message: error.message }
    }
    render() {
        return this.state.message ? <p>{ this.state.message }</p> : <>{ this.props.children }</>
    }
}

describe( 'store subscriptions', () => {
    test( 'A selector depending on a prop follows the prop', () => {
        const { store, useSelector } = setup()
        const Item = ( { id }: { id: string } ) => <p>{ useSelector( state => state.items[ id ].name ) }</p>

        const { container, rerender } = render( <Item id="a"/> )
        rerender( <Item id="b"/> )
        expect( container.textContent ).toBe( 'B' )

        // The subscription follows the new prop too.
        act( () => {
            store.dispatch( { type: 'REMOVE', payload: 'a' } )
        } )
        expect( container.textContent ).toBe( 'B' )
    } )

    test( 'The previous reference is kept while the selection is shallowly equal', () => {
        const { useSelector } = setup()
        const seen: string[][] = []
        const Names = ( { tick }: { tick: number } ) => {
            seen.push( useSelector( state => Object.keys( state.items ) ) )
            return <p>{ tick }</p>
        }

        const { rerender } = render( <Names tick={ 1 }/> )
        rerender( <Names tick={ 2 }/> )
        expect( seen ).toHaveLength( 2 )
        expect( seen[ 1 ] ).toBe( seen[ 0 ] )
    } )

    test.each( [
        [ 'useEffect', React.useEffect ],
        [ 'useLayoutEffect', React.useLayoutEffect ],
    ] )( 'Changes dispatched by a child in %s on mount are not missed', ( _, useEffect ) => {
        const { store, useSelector, connect } = setup()
        const Child = () => {
            useEffect( () => {
                store.dispatch( { type: 'COUNT', payload: 9 } )
            }, [] )
            return null
        }
        const WithHook = () => <p>{ useSelector( state => state.count ) }<Child/></p>
        const Connected = connect( ( { count } ) => ( { count } ) )( () => ( {} ) )( ( { count } ) => <p>{ count }<Child/></p> )

        expect( render( <WithHook/> ).container.textContent ).toBe( '9' )
        act( () => {
            store.dispatch( { type: 'COUNT', payload: 0 } )
        } )
        expect( render( <Connected/> ).container.textContent ).toBe( '9' )
    } )

    test( 'Changes dispatched by a child in componentDidMount are not missed', () => {
        const { store, useSelector } = setup()
        class Child extends React.Component {
            componentDidMount() {
                store.dispatch( { type: 'COUNT', payload: 9 } )
            }
            render() {
                return null
            }
        }
        const Parent = () => <p>{ useSelector( state => state.count ) }<Child/></p>

        expect( render( <Parent/> ).container.textContent ).toBe( '9' )
    } )

    test( 'Functions stored in the state are returned, not called', () => {
        const first = jest.fn()
        const second = jest.fn()
        const store = createRxStore( ( state: { callback: () => void } = { callback: first }, action: { type: 'SWAP' } ) =>
            action.type === 'SWAP' ? { callback: second } : state )
        const [ useSelector ] = createStoreHooks( store )
        let selected: unknown
        const Component = () => {
            selected = useSelector( state => state.callback )
            return null
        }

        render( <Component/> )
        expect( selected ).toBe( first )
        act( () => {
            store.dispatch( { type: 'SWAP' } )
        } )
        expect( selected ).toBe( second )
        expect( first ).not.toBeCalled()
        expect( second ).not.toBeCalled()
    } )

    test( 'A new Date or Map re-renders', () => {
        const { store, useSelector } = setup()
        const Component = () => {
            const date = useSelector( state => state.date )
            const map = useSelector( state => state.map )
            return <p>{ date.getTime() }:{ map.size }</p>
        }

        const { container } = render( <Component/> )
        act( () => {
            store.dispatch( { type: 'DATE', payload: new Date( 5 ) } )
        } )
        expect( container.textContent ).toBe( '5:0' )
        act( () => {
            store.dispatch( { type: 'MAP', payload: new Map( [ [ 'a', 1 ] ] ) } )
        } )
        expect( container.textContent ).toBe( '5:1' )
    } )

    test.each( [
        [ 'inside', ( callback: () => void ) => act( async () => callback() ) ],
        // e.g. a timer or a network response, where React renders synchronously
        [ 'outside', async ( callback: () => void ) => callback() ],
    ] )( 'A parent can remove the item its child selects, %s a React batch', async ( _, run ) => {
        // React warns about updates outside of `act`, which is the point of the second case.
        const error = jest.spyOn( console, 'error' ).mockImplementation( () => undefined )
        const { store, useSelector } = setup()
        const Item = ( { id }: { id: string } ) => <li>{ useSelector( state => state.items[ id ].name ) }</li>
        const List = () => {
            const ids = useSelector( state => Object.keys( state.items ) )
            return <ul>{ ids.map( id => <Item key={ id } id={ id }/> ) }</ul>
        }

        const { container } = render( <ErrorBoundary><List/></ErrorBoundary> )
        await run( () => {
            store.dispatch( { type: 'REMOVE', payload: 'a' } )
        } )
        expect( container.textContent ).toBe( 'B' )
        error.mockRestore()
    } )

    test( 'A selector which keeps throwing reaches the error boundary', async () => {
        jest.spyOn( console, 'error' ).mockImplementation( () => undefined )
        const { store, useSelector } = setup()
        const Item = () => <p>{ useSelector( state => state.items.a.name ) }</p>

        const { container } = render( <ErrorBoundary><Item/></ErrorBoundary> )
        await act( async () => {
            store.dispatch( { type: 'REMOVE', payload: 'a' } )
        } )
        expect( container.textContent ).toMatch( /name/ )
        jest.restoreAllMocks()
    } )

    test( 'Unmounting unsubscribes', () => {
        const { store, useSelector } = setup()
        const unsubscribe = jest.fn()
        const subscribe = store.subscribe
        store.subscribe = listener => {
            const original = subscribe( listener )
            return () => {
                unsubscribe()
                original()
            }
        }
        const selector = jest.fn( ( state: State ) => state.count )
        const Component = () => <p>{ useSelector( selector ) }</p>

        const { unmount } = render( <Component/> )
        unmount()
        selector.mockClear()
        store.dispatch( { type: 'COUNT', payload: 1 } )
        expect( unsubscribe ).toBeCalledTimes( 1 )
        expect( selector ).not.toBeCalled()
    } )
} )
