import * as React from "react"
import { RxStore } from "rxstore-observer"
import { AnyRxAction, InjectorConfig } from '../types'
import useIsomorphicLayoutEffect from '../utils/use-isomorphic-layout-effect'

/**
 * Consumer factory, used to connect existing
 * React Context to the store. The generated
 * consumer will subscribe to any actions dispatched
 * which can be used to perform side effects By doing 
 * this, the store would be able to control the context's 
 * value by dispatching certain action objects.
 * 
 * @example
 * ```jsx
 * import * as React from 'react'
 * import { inject } from 'react-rxstore-observer'
 * import ViewportContext, { Provider } from './viewport-context'
 * import { render } from 'react-dom'
 * import store, { useDispatch } from './store'
 * 
 * const ConnectedViewportContext = inject(store, {
 *      context: ViewportContext,
 *      type: "CHANGE_VIEWPORT",
 *      subscribe: (props, { payload: { width }}) => {
 *          props.changeViewport( width )
 *          return () => {
 *              // Cleanup function for every context value changes.
 *          }
 *      },
 *      setup: (props, getState, dispatch) => {
 *          // Do something before running the subscription.
 *      }
 * })
 * 
 * render(
 *      <Provider>
 *          <ConnectedViewportContext>
 *              <App/>
 *          </ConnectedViewportContext>
 *      </Provider>,
 *      document.getElementById('root')
 * )
 * 
 * ```
 * 
 * @param {RxStore<S, T>} store 
 * @param {InjectorConfig} injectorConfig 
 * @return {React.ComponentType} consumer component.
 */
const inject = <
    S extends Record<string, any>, 
    T extends AnyRxAction, 
    U extends any
>( store: RxStore<S, T>, injectorConfig: InjectorConfig<S, T, U> ) => {
    if ( typeof injectorConfig !== 'object' || injectorConfig === null ) {
        throw new Error( 'Parameter passed not a valid injector config. Make sure to return an object.' )
    }

    if ( ! injectorConfig.context ) {
        throw new Error( '`context` is not passed inside the injector config.' )
    }

    if ( ! injectorConfig.subscribe || typeof injectorConfig.subscribe !== 'function' ) {
        throw new Error( '`subscribe` must be of type function inside the injector config' )
    }

    if ( ! store.getState || ! store.dispatch ) {
        throw new Error( 'Parameter passed is not a valid store.' )
    }

    /**
     * Runs `setup` and subscribes to the store for one context value.
     * Returns the function which undoes both.
     */
    const connectContext = ( injectorContext: U ) => {
        const setupCleanup = injectorConfig.setup
            ? injectorConfig.setup( injectorContext, store.getState, store.dispatch )
            : undefined
        let cleanups: Array<() => void> = []
        let isSubscribed = true

        const runCleanups = () => {
            const pending = cleanups
            cleanups = []
            pending.forEach( cleanup => cleanup() )
        }

        const unsubscribe = store.subscribe( action => {
            const { type } = injectorConfig
            if ( type !== undefined && action.type !== type ) {
                return
            }

            runCleanups()
            const cleanup = injectorConfig.subscribe( injectorContext, action )
            if ( typeof cleanup === 'function' ) {
                cleanups.push( cleanup )
                // `subscribe` may have caused its own teardown.
                if ( ! isSubscribed ) {
                    runCleanups()
                }
            }
        } )

        return () => {
            isSubscribed = false
            unsubscribe()
            runCleanups()
            if ( typeof setupCleanup === 'function' ) {
                setupCleanup()
            }
        }
    }

    type TeardownRef = React.MutableRefObject<( () => void ) | null>

    const teardown = ( teardownRef: TeardownRef ) => {
        const current = teardownRef.current
        teardownRef.current = null
        if ( current ) {
            current()
        }
    }

    /**
     * Rendered before the children, so that it is subscribed before any of
     * them can dispatch while mounting.
     */
    const Subscriber = ( { teardownRef }: { teardownRef: TeardownRef } ) => {
        const injectorContext = React.useContext( injectorConfig.context )
        useIsomorphicLayoutEffect( () => {
            teardown( teardownRef )
            teardownRef.current = connectContext( injectorContext )
        }, [ injectorContext ] )

        return null
    }

    /**
     * Rendered after the children, so that it is still subscribed when they
     * dispatch while unmounting.
     */
    const Unsubscriber = ( { teardownRef }: { teardownRef: TeardownRef } ) => {
        useIsomorphicLayoutEffect( () => () => teardown( teardownRef ), [] )

        return null
    }

    const ProviderWithInjectedContext = ( { children }: { children?: React.ReactNode } ) => {
        const teardownRef: TeardownRef = React.useRef<( () => void ) | null>( null )

        return (
            <>
                <Subscriber teardownRef={ teardownRef }/>
                { children }
                <Unsubscriber teardownRef={ teardownRef }/>
            </>
        )
    }

    return ProviderWithInjectedContext
}

export default inject