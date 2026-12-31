import * as React from 'react'
import { createRxStore } from 'rxstore-observer'
import inject from '../inject'
import { act, render } from '@testing-library/react'

interface Action {
    type: 'PING' | 'OTHER'
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const createStore = () => createRxStore( ( state: { value: number } = { value: 0 }, _: Action ) => state )

const Context = React.createContext( 'first' )

describe( 'inject lifecycle', () => {
    test( 'Without a type, every action is received', () => {
        const store = createStore()
        const subscribe = jest.fn()
        const Injected = inject( store, { context: Context, subscribe } )

        render( <Injected/> )
        store.dispatch( { type: 'PING' } )
        store.dispatch( { type: 'OTHER' } )
        expect( subscribe.mock.calls.map( ( [ , action ] ) => action.type ) ).toEqual( [ 'PING', 'OTHER' ] )
    } )

    test( 'With a type, only that action is received', () => {
        const store = createStore()
        const subscribe = jest.fn()
        const Injected = inject( store, { type: 'PING', context: Context, subscribe } )

        render( <Injected/> )
        store.dispatch( { type: 'OTHER' } )
        store.dispatch( { type: 'PING' } )
        expect( subscribe ).toBeCalledTimes( 1 )
    } )

    test( 'Cleanup from subscribe runs before the next call, on context change and on unmount', () => {
        const store = createStore()
        const log: string[] = []
        let calls = 0
        const Injected = inject( store, {
            type: 'PING',
            context: Context,
            subscribe: value => {
                const call = ++ calls
                log.push( `run ${ call } ${ value }` )
                return () => log.push( `cleanup ${ call }` )
            },
            setup: value => {
                log.push( `setup ${ value }` )
                return () => log.push( `teardown ${ value }` )
            },
        } )
        const Root = ( { value }: { value: string } ) => <Context.Provider value={ value }><Injected/></Context.Provider>

        const { rerender, unmount } = render( <Root value="first"/> )
        store.dispatch( { type: 'PING' } )
        store.dispatch( { type: 'PING' } )
        rerender( <Root value="second"/> )
        store.dispatch( { type: 'PING' } )
        unmount()
        store.dispatch( { type: 'PING' } )

        expect( log ).toEqual( [
            'setup first',
            'run 1 first',
            'cleanup 1',
            'run 2 first',
            'cleanup 2',
            'teardown first',
            'setup second',
            'run 3 second',
            'cleanup 3',
            'teardown second',
        ] )
    } )

    test( 'No cleanup is lost when subscribe dispatches its own action', () => {
        const store = createStore()
        const cleanup = jest.fn()
        let calls = 0
        const Injected = inject( store, {
            type: 'PING',
            context: Context,
            subscribe: () => {
                if ( ++ calls === 1 ) {
                    store.dispatch( { type: 'PING' } )
                }
                return cleanup
            },
        } )

        const { unmount } = render( <Injected/> )
        store.dispatch( { type: 'PING' } )
        unmount()
        expect( cleanup ).toBeCalledTimes( 2 )
    } )

    test.each( [
        [ 'useEffect', React.useEffect ],
        [ 'useLayoutEffect', React.useLayoutEffect ],
    ] )( 'Actions dispatched by a child in %s on mount are received', ( _, useEffect ) => {
        const store = createStore()
        const subscribe = jest.fn()
        const Injected = inject( store, { type: 'PING', context: Context, subscribe } )
        const Child = () => {
            useEffect( () => {
                store.dispatch( { type: 'PING' } )
            }, [] )
            return null
        }

        render( <Injected><Child/></Injected> )
        expect( subscribe ).toBeCalledTimes( 1 )
    } )

    test( 'Actions dispatched by a child in componentDidMount and componentWillUnmount are received', () => {
        const store = createStore()
        const subscribe = jest.fn()
        const Injected = inject( store, { type: 'PING', context: Context, subscribe } )
        class Child extends React.Component {
            componentDidMount() {
                store.dispatch( { type: 'PING' } )
            }
            componentWillUnmount() {
                store.dispatch( { type: 'PING' } )
            }
            render() {
                return null
            }
        }

        const { unmount } = render( <Injected><Child/></Injected> )
        expect( subscribe ).toBeCalledTimes( 1 )
        unmount()
        expect( subscribe ).toBeCalledTimes( 2 )
        store.dispatch( { type: 'PING' } )
        expect( subscribe ).toBeCalledTimes( 2 )
    } )

    test( 'A child dispatching after a context change reaches the new value', () => {
        const store = createStore()
        const subscribe = jest.fn()
        const Injected = inject( store, { type: 'PING', context: Context, subscribe } )
        const Child = () => {
            const value = React.useContext( Context )
            React.useLayoutEffect( () => {
                store.dispatch( { type: 'PING' } )
            }, [ value ] )
            return null
        }
        const Root = ( { value }: { value: string } ) => <Context.Provider value={ value }><Injected><Child/></Injected></Context.Provider>

        const { rerender } = render( <Root value="first"/> )
        act( () => rerender( <Root value="second"/> ) )
        expect( subscribe.mock.calls.map( ( [ value ] ) => value ) ).toEqual( [ 'first', 'second' ] )
    } )

    test( 'A null config is reported clearly', () => {
        expect( () => inject( createStore(), null as any ) ).toThrow( 'not a valid injector config' )
    } )
} )
