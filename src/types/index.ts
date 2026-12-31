import { Action, RxDispatch, RxStore } from 'rxstore-observer'

/**
 * Action shape accepted by every supported version
 * of `rxstore-observer`.
 */
export type AnyRxAction = Action & Record<string, any>

/**
 * Combined props from original component
 * props, store map, and dispatch map.
 */
export type WithConnectProps<
    M extends Record<string, any>,
    D extends Record<string, any>,
    P extends Record<string, any>
> = M & D & P

export interface InjectorConfig<S, T extends AnyRxAction, P extends any> {
    /**
     * Action type in
     * which the store will subscribe to.
     * If not specified, the injector
     * will subscribe to any action changes.
     */
    type?: T[ 'type' ]
    /**
     * An instance of React Context.
     */
    context: React.Context<P>
    /**
     * Subscribe function which will
     * run on every action dispatched in
     * store.
     * 
     * The first argument is the current value of the
     * Context.
     * 
     * The second argument is the latest action dispatched.
     * If the `type` property is specified, the subscribe
     * function will only run everytime it matches the current action
     * type.
     * 
     * If it returns a function, it will run before
     * the next call of the subscribe function, and when
     * the context value changes or the consumer unmounts.
     */
    subscribe: ( p: P, a: T ) => any
    /**
     * Setup function which will run BEFORE running
     * the subscribe function.
     * 
     * If it returns a function, it will run
     * as a cleanup to every state change inside
     * the context.
     * 
     * The first argument is the current value of the
     * Context. 
     * 
     * The second argument is the `getState` function of the
     * store. It returns the latest state of the store.
     * 
     * The third argument is the `dispatch` function of the
     * store. It is used to dispatch any action.
     */
    setup?: ( p: P, g: RxStore<S, T>[ "getState" ], d: RxDispatch<T> ) => any
}