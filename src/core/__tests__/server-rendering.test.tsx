/**
 * @jest-environment node
 */
import * as React from 'react'
import { createRxStore } from 'rxstore-observer'
import createStoreHooks from '../create-store-hooks'
import createConnector from '../create-connector'
import inject from '../inject'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { renderToString } = require( 'react-dom/server' )

describe( 'server rendering', () => {
    test( 'Renders store values without warnings', () => {
        const error = jest.spyOn( console, 'error' )
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const store = createRxStore( ( state: { name: string } = { name: 'server' }, _: { type: 'NONE' } ) => state )
        const [ useSelector ] = createStoreHooks( store )
        const Injected = inject( store, { context: React.createContext( null ), subscribe: () => undefined } )
        const WithHook = () => <p>{ useSelector( state => state.name ) }</p>
        const Connected = createConnector( store )( state => state )( () => ( {} ) )( ( { name } ) => <p>{ name }</p> )

        const html = renderToString( <Injected><WithHook/><Connected/></Injected> )

        expect( ( html as string ).match( /server/g ) ).toHaveLength( 2 )
        expect( error ).not.toBeCalled()
        error.mockRestore()
    } )
} )
