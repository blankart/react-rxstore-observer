import * as React from "react"
import { RxStore } from "rxstore-observer"
import { AnyRxAction } from '../types'
import shallowEqual from '../utils/shallow-equal'
import useIsomorphicLayoutEffect from '../utils/use-isomorphic-layout-effect'

/**
 * Returns the selected slice of the store and re-renders the component
 * whenever that slice changes.
 * 
 * @internal
 */
const useStore = <
    S extends Record<string, any>,
    T extends AnyRxAction,
    U,
>( store: RxStore<S, T>, mapSelectorFunction: ( s: S ) => U ): U => {
    const [ , forceRender ] = React.useReducer( ( count: number ) => count + 1, 0 )
    const selectorRef = React.useRef( mapSelectorFunction )
    const valueRef = React.useRef<U>( undefined as unknown as U )

    // Selected during render so that selectors depending on props are never stale.
    const selected = mapSelectorFunction( store.getState() )
    const value = shallowEqual( valueRef.current, selected ) ? valueRef.current : selected

    useIsomorphicLayoutEffect( () => {
        selectorRef.current = mapSelectorFunction
        valueRef.current = value
    } )

    useIsomorphicLayoutEffect( () => {
        let isSubscribed = true

        const checkForChanges = () => {
            if ( ! isSubscribed ) {
                return
            }

            try {
                if ( shallowEqual( valueRef.current, selectorRef.current( store.getState() ) ) ) {
                    return
                }
            } catch {
                // The data this component reads is probably gone. Wait until the
                // dispatch is over, so that a parent gets to unmount it first. If it
                // is still mounted, the selector throws again while rendering.
                Promise.resolve().then( () => isSubscribed && forceRender() )
                return
            }

            forceRender()
        }

        const unsubscribe = store.subscribe( checkForChanges )
        // The store may have changed between rendering and subscribing.
        checkForChanges()

        return () => {
            isSubscribed = false
            unsubscribe()
        }
    }, [ store ] )

    return value
}

export default useStore
